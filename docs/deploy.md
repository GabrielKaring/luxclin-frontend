# Guia de deploy — Luxclin Frontend

> **Este é o procedimento-alvo e ainda não foi validado.** Ele descreve como o Next vai ser publicado na
> VPS, ao lado da API e atrás do mesmo nginx, mas depende da entrega de deploy, que ainda não existe no
> repositório: a **imagem** do Next, o **compose de produção** e o **workflow** de deploy. Hoje o
> `next.config.ts` não declara `output`, não há Dockerfile e o único workflow é o
> `.github/workflows/ci.yml`, que verifica o código em push e em PR para `main` e `develop` e não publica
> nada. Quando a entrega de deploy existir,
> execute este guia ponta a ponta e corrija aqui todo passo que não bater.

Do guia do backend, [`luxclin-backend/docs/deploy.md`][deploy-backend], este guia usa três seções e as
cita sem repetir: a 1 (pré-requisitos, Docker e Git), a 11 (verificação de saúde da API) e a 13. A seção
13 declara que o deploy em nuvem da API ainda não existe; dela vêm só a subseção "IP do cliente:
pré-requisito de topologia", com a linha do `X-Forwarded-For` no nginx, e a regra do `TRUSTED_PROXIES`. A
configuração do nginx do lado da API ainda não está documentada em lugar nenhum.

---

## 1. Topologia

```
Navegador → nginx (TLS) → Next → API
```

- **Uma VPS só**: Hostinger KVM 2 com Ubuntu 24.04, a mesma da API, atrás do **mesmo nginx**.
- **Domínio**: `app.luxclin.app.br`, com registro A apontando para o IP da VPS e **DNS only** na
  Cloudflare (proxy desligado). O apex `luxclin.app.br` continua com a landing, que é para onde apontam os
  links de termos e privacidade (`NEXT_PUBLIC_LANDING_URL`, seção 3).
- **O Next é o único ponto exposto ao navegador.** Ele é o BFF: o navegador só fala com `/api/proxy/...`
  do próprio Next, e a API é chamada servidor a servidor
  ([`02-bff-proxy-api.md`](arquitetura/02-bff-proxy-api.md)).
- **Exatamente um proxy na frente do Next.** É o que faz os tetos por IP da API contarem por cliente. O
  motivo está em [`02-bff-proxy-api.md`](arquitetura/02-bff-proxy-api.md), "O pré-requisito de
  topologia", e o lado da API na seção 13 do [guia do backend][deploy-backend], "IP do cliente:
  pré-requisito de topologia". O proxy da Cloudflare ligado seria um segundo proxy em série, e por isso o
  registro fica em DNS only.
- **O Next conecta direto na API**, sem passar de novo pelo nginx. Um proxy entre os dois também entraria
  no `TRUSTED_PROXIES` do backend.

---

## 2. Pré-requisitos

Na VPS valem os da seção 1 do [guia do backend][deploy-backend] (Docker Engine com Compose v2 e Git), mais:

| Requisito | Observação |
|---|---|
| nginx no host | O mesmo que atende a API. Recebe um `server` novo para `app.luxclin.app.br` (seção 6) |
| certbot | Emite e renova o certificado Let's Encrypt (seção 7) |
| Registro A de `app.luxclin.app.br` | Apontando para a VPS, em DNS only, antes de pedir o certificado |
| Usuário de deploy com acesso SSH | O mesmo que roda `docker compose` na VPS; a chave dele fica nos secrets do GitHub (seção 8) |

Node não precisa estar instalado na VPS: ele roda dentro da imagem. A versão é a 22, a mesma do
`ci.yml`.

---

## 3. Variáveis de ambiente de produção

Há três, todas no `.env.example`, e nenhuma é segredo: são URLs.

| Variável | Onde é lida | Valor em produção | Se faltar no build |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Só no servidor: o proxy (`src/app/api/proxy/[...path]/route.ts`), o `serverApi` (`src/shared/api/server.ts`), a renovação de sessão (`src/shared/lib/auth-tokens.ts`) e as Server Actions de `auth` e `onboarding` | O endereço da API **visto de dentro do container do Next**, definido pelo compose de produção. Não é o domínio público | O código cai em `http://localhost:8000`, sem erro |
| `NEXT_PUBLIC_APP_URL` | No navegador: o cliente `api()` (`src/shared/api/client.ts`) chama `${NEXT_PUBLIC_APP_URL}/api/auth/refresh-token` para renovar a sessão | `https://app.luxclin.app.br` | O código cai em `http://localhost:3000`, e o refresh vai para a máquina de quem está usando |
| `NEXT_PUBLIC_LANDING_URL` | No servidor e no navegador: os links de termos e privacidade (`src/shared/lib/legalLinks.ts`) | `https://luxclin.app.br`, que já é o padrão | Usa `https://luxclin.app.br` |

> **`NEXT_PUBLIC_*` é embutida no build, inclusive no código do servidor.** O `next build` troca cada
> `process.env.NEXT_PUBLIC_*` pelo valor que encontrou, e o processo em produção não relê a variável. Um
> build feito com valores-sentinela deixou a URL da API escrita em `.next/server` (no proxy, por exemplo)
> e a da aplicação no JavaScript de `.next/static`. Consequência: os valores de produção precisam estar
> presentes **onde a imagem é construída**, e trocar qualquer um deles exige um build novo. Passar a
> variável só no `environment` do compose não muda nada.

O `NODE_ENV=production` também importa, e não é uma variável a preencher: com ele, os cookies de sessão
saem com `Secure` (`src/shared/lib/session.ts`), o que faz o login funcionar só por HTTPS, e o aviso
`[client-ip]` passa a acusar proxy ausente (seção 9).

---

## 4. Build

O alvo é `output: "standalone"` no `next.config.ts`. A mudança faz parte da entrega de deploy e ainda não
foi feita. Com ela, o `npm run build` (`next build`) gera em `.next/standalone/` um `server.js` com o
mínimo de `node_modules` para rodar, e a imagem não precisa do `node_modules` inteiro.

A pasta `.next/static/` não entra no `standalone`: a imagem copia ela para dentro de
`.next/standalone/.next/static/`. Este repositório não tem pasta `public/` hoje; se ela surgir, também
precisa ser copiada.

O build da imagem roda com as variáveis da seção 3 já nos valores de produção. O build do `ci.yml` usa
valores de desenvolvimento, e serve só para verificar que o projeto compila: ele não é o artefato que vai
para a VPS.

---

## 5. Processo (container)

O Next roda em container na VPS, com `node server.js` a partir da saída `standalone`. O que a imagem e o
compose de produção precisam garantir:

- **Porta publicada só no loopback**, por exemplo `127.0.0.1:3000:3000`. Não é uma decisão nova: é
  consequência da regra, já decidida, de que há exatamente um proxy na frente do Next
  ([`02-bff-proxy-api.md`](arquitetura/02-bff-proxy-api.md), "O pré-requisito de topologia", e a seção 13
  do [guia do backend][deploy-backend]). Com a porta aberta para fora, o navegador chegaria sem proxy, e o
  `x-forwarded-for` que ele mandasse valeria como IP do cliente.
- **`NODE_ENV=production`** no container (seção 3).
- **O Next alcança a API** pelo endereço gravado em `NEXT_PUBLIC_API_URL`: o nome do serviço na rede do
  Docker, se os dois compartilharem uma, ou o endereço do host. Isso decide o valor do `TRUSTED_PROXIES` no
  backend, como descrito na seção 13 do [guia do backend][deploy-backend]: o loopback se o Next conecta
  pelo host, o IP ou o CIDR da rede Docker se conecta de container. Nunca `*`.

Recomendado, mas não decidido: reinício automático (`restart: unless-stopped`) e um teto de memória para o
container, porque a VPS é a mesma da API. Os dois ficam para a entrega de deploy.

O nome do serviço, o diretório do compose e se o Next entra no mesmo arquivo da API ou num próprio são
definidos pela entrega de deploy. Neste guia o serviço aparece como `<SERVICO_NEXT>`.

O Next não guarda estado: a sessão mora nos cookies do navegador e os dados, na API. Não há volume nem
migração do lado do frontend.

---

## 6. nginx

O nginx entra em duas etapas, porque o certificado ainda não existe quando o `server` é criado: primeiro um
`server` só na porta 80, que já encaminha para o Next e atende o desafio do Let's Encrypt; depois o
`certbot --nginx` (seção 7) acrescenta a porta 443, os certificados e o redirecionamento. Um `server` com
`listen 443 ssl` sem `ssl_certificate` reprova no `nginx -t`, e o `certbot --nginx` roda o `nginx -t`
antes de começar, então começar pelo 443 trava o próprio passo que emitiria o certificado.

O `server` manda **tudo** para o Next, inclusive `/api/*`: nesse domínio, `/api/proxy/...` e
`/api/auth/...` são route handlers do próprio Next (`src/app/api/`), não a API.

Estado inicial, antes do certificado:

```nginx
server {
    listen 80;
    server_name app.luxclin.app.br;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

- **`X-Forwarded-For` com `$proxy_add_x_forwarded_for`** é o que acrescenta o IP do cliente ao fim da
  lista. O Next lê o último valor, o único que o navegador não controla. Sem essa linha, todos os clientes
  caem no mesmo balde dos tetos por IP, sem erro nenhum. É a mesma linha da seção 13 do
  [guia do backend][deploy-backend], "IP do cliente: pré-requisito de topologia".
- **`server_tokens off`** vai uma vez só, no bloco `http` do `/etc/nginx/nginx.conf`, porque o nginx é o
  mesmo da API e a diretiva repetida no mesmo contexto reprova no `nginx -t`. Ela tira a versão do nginx
  das respostas e das páginas de erro. O Next responde com `X-Powered-By: Next.js` mesmo assim; se a
  intenção for não anunciar a stack, isso se resolve com `proxy_hide_header X-Powered-By;` ou com
  `poweredByHeader: false` no `next.config.ts`. Nenhum dos dois está decidido.

Do lado da API, a configuração do nginx ainda não está documentada: a seção 13 do
[guia do backend][deploy-backend] traz só a linha do `X-Forwarded-For` e a regra do `TRUSTED_PROXIES`.

---

## 7. TLS

Certificado Let's Encrypt emitido na própria VPS, com o `server` da porta 80 da seção 6 já carregado:

```bash
sudo certbot --nginx -d app.luxclin.app.br
sudo certbot renew --dry-run
```

O desafio HTTP do Let's Encrypt precisa chegar na porta 80 da VPS, por isso o registro A tem que existir
antes do comando. Que ele fique em DNS only vem da regra de exatamente um proxy (seção 1), não do desafio.
O `certbot --nginx` acrescenta ao `server` o `listen 443 ssl` e as linhas do certificado, e passa
a redirecionar a porta 80 para a 443. O segundo comando confere que a renovação automática funciona.

Com o certificado emitido e o site respondendo bem em HTTPS, o HSTS entra no `server` do 443. Estado
final, equivalente ao que o certbot escreve (ele marca as próprias linhas com `# managed by Certbot` e pode
separar o redirecionamento num `server` próprio):

```nginx
server {
    listen 443 ssl;
    server_name app.luxclin.app.br;

    ssl_certificate /etc/letsencrypt/live/app.luxclin.app.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.luxclin.app.br/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    add_header Strict-Transport-Security "max-age=31536000" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name app.luxclin.app.br;
    return 301 https://$host$request_uri;
}
```

**Por que o HSTS entra por último.** O navegador só aceita o header recebido por HTTPS com certificado
válido, e depois de aceitar trava o domínio em HTTPS pelo `max-age` inteiro, mesmo que o certificado
quebre depois: aí não há como abrir o site nem clicando em "continuar". Por isso ele só entra quando o TLS
já está estável, com a renovação conferida.

---

## 8. CI/CD

O deploy é feito pelo GitHub Actions, via SSH na VPS, a cada push na `main`. **Nunca à mão.** O workflow é
parte da entrega de deploy; o `ci.yml` de hoje continua só verificando o código, sem publicar nada: lint,
typecheck, build e testes em push e em PR para `main` e `develop`, e SonarCloud em PR para a `develop` e
em push na `main`.

- **Segredos** em secrets do GitHub: o host da VPS, o usuário de deploy e a chave SSH dele. As três
  variáveis da seção 3 não são segredo, porque terminam no JavaScript que o navegador baixa, mas precisam
  chegar ao build da imagem.
- **O que o workflow faz na VPS**: atualizar a imagem do Next e recriar o container com
  `docker compose up -d`. Se a imagem é construída no runner e publicada num registro, ou construída na
  própria VPS, é decisão da entrega de deploy. Nos dois casos vale a regra da seção 3: o build roda com os
  valores de produção.

---

## 9. Verificação

Depois de cada deploy:

```bash
curl -I https://app.luxclin.app.br/login      # 200
curl -I https://app.luxclin.app.br/           # 307 para /login, sem sessão
curl -i https://app.luxclin.app.br/api/proxy/api/health
```

O terceiro passa pelo BFF e chega no `/api/health` da API. A resposta esperada é a da seção 11 do
[guia do backend][deploy-backend]. Um `500` aqui, com o log do Next mostrando `fetch failed`, quer dizer que
o Next não alcança a API: confira o `NEXT_PUBLIC_API_URL` usado no build e a rede entre os containers.

### Checklist

- [ ] `https://app.luxclin.app.br/login` abre com certificado válido
- [ ] `curl http://<IP_DA_VPS>:3000` feito de fora da VPS **não** responde: o Next só é alcançável pelo nginx
- [ ] `/api/proxy/api/health` devolve o health da API
- [ ] login pelo navegador funciona, e os cookies `access_token` e `refresh_token` aparecem com `Secure` e `HttpOnly`
- [ ] depois de um login vindo de fora, o log do Next **não** tem a linha `[client-ip]`:

  ```bash
  docker compose logs <SERVICO_NEXT> | grep client-ip
  ```

  A linha com `hop mais próximo de x-forwarded-for é loopback ou rede privada` quer dizer que o nginx não
  está acrescentando o IP do cliente. Rodando o build de produção sem nginx na frente, ela aparece na
  primeira chamada ao proxy. O significado de cada motivo está em
  [`02-bff-proxy-api.md`](arquitetura/02-bff-proxy-api.md), "O aviso `[client-ip]` no log".
- [ ] do lado da API, o checklist da seção 11 e o `TRUSTED_PROXIES` da seção 13 do
  [guia do backend][deploy-backend]

---

## 10. Rollback

Como o deploy nunca é à mão, o caminho padrão é um `git revert` do commit problemático, mergeado na
`main`: o workflow publica a versão anterior como publica qualquer outra.

Um caminho mais rápido, voltando o container para a imagem anterior sem rebuild, só existe se a entrega de
deploy guardar as imagens com uma tag por versão (o SHA do commit, por exemplo). Fica para ela decidir.

O rollback do frontend não mexe em dado: o Next não tem banco e a sessão está nos cookies, que continuam
válidos. O que precisa de atenção é o contrato com a API. Se a versão nova do Next acompanhou uma mudança
de contrato no backend, voltar só o frontend quebra as telas que dependem dela, e o rollback precisa ser
combinado com o do backend.

---

## O que a entrega de deploy precisa trazer

- [ ] `output: "standalone"` no `next.config.ts`
- [ ] Dockerfile do Next, com Node 22, build com as variáveis de produção e `NODE_ENV=production`
- [ ] serviço do Next no compose de produção, com porta só no loopback (e a decisão sobre reinício automático e teto de memória, recomendados na seção 5)
- [ ] `server` do nginx para `app.luxclin.app.br` e certificado Let's Encrypt
- [ ] workflow de deploy na `main`, via SSH, com os secrets
- [ ] `TRUSTED_PROXIES` do backend apontando para onde o Next conecta
- [ ] este guia executado ponta a ponta e o aviso do topo removido

## Referências

- Guia de deploy do backend: [`luxclin-backend/docs/deploy.md`][deploy-backend]
- BFF, cliente `api()` e IP do cliente: [`arquitetura/02-bff-proxy-api.md`](arquitetura/02-bff-proxy-api.md)
- Sessão e cookies: [`arquitetura/05-autenticacao-sessao.md`](arquitetura/05-autenticacao-sessao.md)
- Especificação de requisitos (backend): [`luxclin-backend/docs/requisitos`][requisitos]

[deploy-backend]: https://github.com/GabrielKaring/luxclin-backend/blob/develop/docs/deploy.md
[requisitos]: https://github.com/GabrielKaring/luxclin-backend/tree/develop/docs/requisitos

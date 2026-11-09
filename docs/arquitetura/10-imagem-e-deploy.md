# 10. Imagem de produção e deploy

## O problema

O front roda na VPS como o serviço `web` do Compose de produção, atrás do nginx, ao lado da API e do
serviço de ML. A pilha (o `docker-compose.prod.yml`, o nginx e os scripts de `deploy/`) é do
repositório do backend. Do lado do front ficam três coisas: a imagem que o serviço `web` roda, a
recusa de subir sem o endereço da API e o pipeline que publica cada commit da `main`.

O runbook da VPS (bootstrap, `.env` da pilha, backup, restore e o `deploy.sh` por dentro) está no
`docs/deploy.md` do repositório do backend, e não é repetido aqui.

## A imagem: `Dockerfile`

Três estágios, todos sobre a mesma base:

| Estágio | O que faz |
|---|---|
| `deps` | `npm ci` a partir do `package.json` e do `package-lock.json` |
| `build` | `npm run build` com o `node_modules` do estágio anterior, e apaga os `.map` no mesmo passo |
| `runtime` | só a saída `standalone` do Next e os estáticos; é a imagem publicada |

- **Base fixada por digest.** `NODE_IMAGE` (Node 22 em Alpine) e `NODE_IMAGE_DIGEST` são `ARG` no
  topo do arquivo, e os três `FROM` usam `${NODE_IMAGE}@${NODE_IMAGE_DIGEST}`: trocar a tag sem
  trocar o digest não muda a base. O estágio final grava os dois em
  `LABEL org.opencontainers.image.base.name` e `org.opencontainers.image.base.digest`, para quem
  inspeciona a imagem saber de qual base ela veio.
- **Saída `standalone`** (`output: "standalone"` no `next.config.ts`): o build gera um `server.js`
  com só os módulos que ele usa. O runtime copia `.next/standalone` e `.next/static` e roda
  `node server.js`, na porta `3000` (`HOSTNAME=0.0.0.0`, `PORT=3000`, `NODE_ENV=production`).
- **Usuário não root.** O processo roda como `node` (uid 1000); o único diretório gravável que a
  imagem prepara é o `.next/cache`.
- **Só o que produção usa.** O runtime apaga `npm`, `npx`, `corepack`, `yarn` e `yarnpkg` da base. O
  `sharp` e os binários `@img` ficam fora do rastreamento do standalone
  (`outputFileTracingExcludes`), e por isso as imagens vão sem otimização do Next
  (`images.unoptimized: true`). O `.dockerignore` deixa fora do contexto testes, `docs`, `.env*`,
  `.git`, `.github` e a configuração de Jest e Sonar: nenhum `.env` local entra na imagem. O
  servidor também não anuncia o framework: com `poweredByHeader: false`, nenhuma resposta leva o
  cabeçalho `X-Powered-By`.
- **Headers de segurança no Next.** O `headers()` do `next.config.ts` põe em toda resposta
  (`source: "/:path*"`) `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` e
  `Referrer-Policy: strict-origin-when-cross-origin`. O HSTS fica no nginx do back, que não
  acrescenta outro header ao domínio do app. A CSP não está no `next.config`: ela fica no middleware
  ([CSP com nonce](#csp-com-nonce-no-middleware)), porque leva um nonce novo por requisição, e
  declará-la nos dois lugares faria o header sair duas vezes.
- **O build não precisa de `API_URL`.** O endereço da API é lido em runtime
  ([documento 2](02-bff-proxy-api.md#o-endereço-da-api-api_url-lida-em-runtime)), e a mesma imagem
  serve a qualquer ambiente. A ressalva são as variáveis `NEXT_PUBLIC_*`, embutidas no build: o
  host e a chave do Reverb ficam presos à imagem
  ([aviso em tempo real no build](#aviso-em-tempo-real-no-build)).

Para gerar e rodar a imagem localmente:

```bash
docker build -t luxclin-frontend .
docker run --rm -p 3000:3000 -e API_URL=<endereço da API visto de dentro do container> luxclin-frontend
```

## CSP com nonce no middleware

- **Quem monta.** `src/shared/lib/content-security-policy.ts`. O `proxy()` de
  `src/shared/lib/proxy.ts`, que o `src/middleware.ts` chama, gera um nonce novo por requisição
  (`generateNonce`) e pede a CSP a `contentSecurityPolicy(nonce)`. A CSP vai no header da requisição
  repassada ao Next, junto do nonce em `x-nonce`, e no header da resposta, em toda saída do
  middleware, inclusive nos redirects.
- **Quem aplica o nonce.** O Next lê o nonce da CSP que chega na requisição e o aplica aos próprios
  scripts. O `src/app/layout.tsx` lê o `x-nonce` de `headers()` e o repassa ao `ThemeProvider` do
  `next-themes` (`src/shared/providers/index.tsx`), cujo script inline também precisa dele.
- **Toda página é dinâmica.** O nonce muda a cada requisição, então nenhum HTML pode sair pronto do
  build; o layout raiz ler `headers()` já obriga a renderização por requisição. A área privada já
  era dinâmica por cookie; o efeito novo fica nas páginas públicas.
- **Origens que vêm de env.** O `img-src` acrescenta o R2 (`https://*.r2.cloudflarestorage.com`,
  das URLs temporárias assinadas) em todo ambiente. A origem do `API_URL` entra no `img-src` só em
  dev, para as fotos servidas pela rota assinada do disco local do back. Nos ambientes publicados,
  as imagens chegam só pelas URLs temporárias do R2, e o `API_URL` ali é o endereço interno da rede
  do Docker, que não entra na CSP. O `connect-src` acrescenta o WebSocket do Reverb, montado de
  `NEXT_PUBLIC_REVERB_HOST`, `NEXT_PUBLIC_REVERB_PORT` e `NEXT_PUBLIC_REVERB_SCHEME` (`wss` com
  `https`, vazio ou ausente, que vale `https`; `ws` só com outro scheme explícito). Nenhum dos dois
  casos quebra a CSP, mas a tolerância não é a mesma: em dev, o `API_URL` passa por `new URL`, e
  vazio ou inválido tira a origem do `img-src` (fora de dev nem é validado); no Reverb, só o host
  vazio tira a origem do `connect-src`. Host inválido entra na diretiva como veio, e porta vazia ou
  não numérica tira só a porta (`realtimeOrigin`). Em dev, o `script-src` ganha `'unsafe-eval'`, que
  o `next dev` exige.
- **Origem nova.** Entra na lista de diretivas de `buildContentSecurityPolicy`, no mesmo arquivo; se
  depender de ambiente, como um campo novo de `ContentSecurityPolicySources` preenchido em
  `contentSecurityPolicy()`.
- **Prova no build de produção.** CSP errada não quebra o build: o navegador bloqueia o recurso e o
  app para de funcionar só em execução, com a violação no console. Por isso a conferência se faz no
  mesmo servidor que a imagem roda ([saída `standalone`](#a-imagem-dockerfile)), com o console
  aberto, e não no `next dev`, que roda com outra CSP. Nem no `npm run start`: o `next start` avisa
  que não funciona com `output: "standalone"`. O standalone local roda com `NODE_ENV=production`,
  então o `img-src` não traz a origem do `API_URL` e as fotos servidas pelo disco local do back não
  carregam ali; isso é esperado e não indica CSP errada. O caminho repete o do `Dockerfile`, que
  copia o `.next/static` para dentro do standalone (o projeto não tem `public/`):

  ```bash
  npm run build
  cp -r .next/static .next/standalone/.next/static
  cd .next/standalone
  PORT=3000 API_URL=<endereço da API> node server.js
  ```

## Boot recusado sem `API_URL`: `src/instrumentation.ts`

O Next chama o `register()` de `src/instrumentation.ts` uma vez, quando o servidor sobe. No runtime
Node ele chama `apiUrl()`: com `NODE_ENV=production` e `API_URL` ausente, vazia ou só com espaços,
`apiUrl()` lança, o `register()` escreve a mensagem no stderr e encerra o processo com código 1.

```text
API_URL não definida: o front não sobe em produção sem o endereço da API
```

A mensagem nomeia a variável e não imprime valor nenhum. O erro aparece no boot, e não na primeira
requisição que precisaria da API: sem isso, o container subiria saudável (a página inicial responde
sem falar com a API) e cada chamada de dados falharia depois.

Consequência no deploy: um `web.env` sem `API_URL` faz o container sair a cada tentativa de subir, o
health do `deploy.sh web` não recebe 2xx nem 3xx no prazo, o script volta o serviço para a tag e
para o `web.env` que estavam publicados e **sai com 6**. O job do pipeline fica vermelho e o que
estava no ar continua no ar.

Isso vale depois que o front já foi publicado uma vez. No primeiro deploy, a tag anterior no `.env`
da pilha é o placeholder `nao-publicada` que o bootstrap da VPS grava: o rollback tenta subir essa
tag, que não existe no registry, e o script **sai com 7**. O `web` fica fora do ar, como já estava,
até um deploy com `API_URL` passar.

Fora de produção nada disso acontece: `npm run dev` sem `API_URL` usa `http://localhost:8000`.

## O pipeline: `.github/workflows/deploy.yml`

### Gatilho e guarda de ordem

- **Gatilho:** `workflow_run` do `CI — Frontend`, concluído, na `main`. O job só roda quando o CI
  terminou com sucesso e veio de um push (não de PR).
- **Um deploy por vez:** `concurrency` no grupo `deploy-production`, sem cancelar o que está
  rodando. O job usa o environment `production` e roda em `vars.DEPLOY_RUNS_ON`, ou `ubuntu-latest`
  se a variável estiver vazia.
- **Guarda da ponta da `main`:** os CIs terminam fora de ordem, e um Re-run traz de volta um commit
  velho. O passo `Conferir se o commit ainda é a ponta da main` publica quando o SHA é a ponta, ou
  quando é ancestral dela e, entre os dois, só mudou o que o `paths-ignore` do push do `ci.yml` da
  ponta ignora (o código publicado é o mesmo). Se veio código depois, o job encerra **verde** sem
  tocar na VPS, com um aviso, e a publicação fica com o commit mais novo. Erro do próprio `git` e um
  `ci.yml` cujo push usa `paths:` ou cujo `paths-ignore` não é lista deixam o job vermelho. Todos os
  passos seguintes dependem dessa guarda.
- **Dependências do runner:** `git`, o cliente `ssh`, `docker` com buildx, `gh` e `python3` com
  PyYAML (a guarda da ponta faz `import yaml`). O `ubuntu-latest` traz tudo; um runner self-hosted
  em `DEPLOY_RUNS_ON` precisa ter cada um. Quando o SHA já é a ponta, a guarda sai antes de chamar o
  `python3`; sem o PyYAML, ela fica vermelha sempre que o commit não é a ponta, e nada é publicado.
  Por isso um deploy verde não prova que o PyYAML está no runner.

### Build e push no GHCR

`docker/build-push-action` com o `Dockerfile` acima, `linux/amd64`, `provenance: mode=max` e cache
do GitHub Actions no escopo `web-prod`. A imagem é `ghcr.io/gabrielkaring/luxclin-frontend` com uma
tag só: o SHA completo do commit. Não existe tag `latest`; a VPS só conhece a tag que o `deploy.sh`
grava. Os labels `org.opencontainers.image.source` e `org.opencontainers.image.revision` apontam o
repositório e o commit. O passo passa ao build as variáveis do Sentry como `build-args` e o
`SENTRY_AUTH_TOKEN` como build secret; sem elas o build não envia nada
([documento 11](11-observabilidade.md#source-maps-no-build)). As quatro `NEXT_PUBLIC_REVERB_*`
também vão como `build-args` ([aviso em tempo real no build](#aviso-em-tempo-real-no-build)).

### O `web.env` a partir do secret `WEB_ENV`

O SSH é configurado só no `RUNNER_TEMP` (o `~/.ssh` do runner não é tocado), com
`StrictHostKeyChecking yes` contra as linhas de `DEPLOY_KNOWN_HOSTS`. O conteúdo do secret `WEB_ENV`
vai pela entrada padrão para `deploy/write-env.sh web.env` na VPS, e o segredo não aparece na linha
de comando do servidor. O `write-env.sh` recusa entrada vazia e guarda a config publicada em
`web.env.prev` até o `deploy.sh` decidir.

O `WEB_ENV` é o `web.env` inteiro, e `API_URL` é obrigatória nele:

```dotenv
API_URL=http://nginx:8080
```

O `write-env.sh` não confere o conteúdo; quem recusa a falta de `API_URL` é o boot do próprio front
(seção anterior), e o deploy sai com 6. `PORT` já vem `3000` da imagem. `SENTRY_DSN` é opcional e
liga o envio de erros do servidor ([documento 11](11-observabilidade.md)).

### Publicação

```bash
deploy.sh web <sha> --registry-user <ator do workflow>
```

O token do GitHub vai pela entrada padrão para o login de uso único no `ghcr.io`. O `deploy.sh`
grava `FRONTEND_TAG`, recria só o serviço `web`, espera o health pelo nginx e, sem resposta, volta à
tag e à config publicadas. Qualquer saída diferente de 0 deixa o job vermelho:

| Saída | Significado |
|---|---|
| 0 | publicado |
| 2 | uso inválido (serviço, tag, argumento ou token vazio), `.env` da pilha ausente ou `DEPLOY_HEALTH_TIMEOUT` que não passa do cache de DNS do nginx |
| 3 | outra publicação segurou o lock além do prazo |
| 4 | login ou pull recusado; tag e config continuam as publicadas |
| 6 | health reprovou e o rollback respondeu: tag e config de volta às publicadas |
| 7 | health reprovou e não havia para onde voltar, ou o rollback também reprovou |
| 1 | erro inesperado do script; olhar o `deploy.log` na VPS |

### Limpeza do GHCR

Depois da publicação verde, o passo `Apagar do GHCR as versões antigas da imagem` mantém os
`KEEP: 10` índices com tag mais novos e tudo o que cada um referencia (com `provenance`, cada
publicação deixa o índice com a tag do SHA e, sem tag, a imagem e a atestação). Todo o resto sai,
inclusive versão órfã de Re-run. O rollback automático não depende desse número: ele volta para a
tag que estava no ar, que é a publicada no deploy anterior. As outras servem para voltar à mão a uma
versão mais velha.

- **Falha fechada:** se a tag recém-publicada não está entre as 10 mais novas, ou se a listagem ou o
  `docker buildx imagetools inspect` são recusados, o passo fica vermelho **sem apagar nada**. Um
  `DELETE` recusado no meio para o passo; o que já saiu fica fora. Uma causa possível do primeiro
  caso é o GHCR ainda não listar a versão recém-publicada: a listagem roda minutos depois do push e
  o SHA publicado não aparece nela. Não é deploy ruim: a versão nova já está no ar, nada foi apagado
  e a próxima publicação faz a limpeza.
- **Só depois do deploy verde:** é passo comum, sem `always()`. Rollback (saída 6) ou qualquer falha
  antes pula a limpeza.
- **Permissão:** o passo usa o `GITHUB_TOKEN` com o `packages: write` do job. Se a listagem ou o
  `DELETE` derem 403, o ajuste é no pacote, não um token pessoal: **Package settings → Manage
  Actions access**, com o repositório `luxclin-frontend` no papel **Admin**.

O último passo, `Remover a chave`, roda sempre e apaga o diretório do SSH no `RUNNER_TEMP`.

### Aviso em tempo real no build

A tela de Pacientes recebe o fim da exportação pelo websocket do Reverb, que o navegador abre direto
na API. As quatro `NEXT_PUBLIC_REVERB_*` são variáveis do repositório, passadas como build args no
`deploy.yml` e declaradas como `ARG` no estágio `build` do `Dockerfile`, do mesmo jeito que o
`NEXT_PUBLIC_SENTRY_DSN`. O `src/shared/lib/realtime.ts` lê as quatro.

| Variável | Produção | Desenvolvimento (`.env.local`) | Sem valor |
|---|---|---|---|
| `NEXT_PUBLIC_REVERB_KEY` | a `REVERB_APP_KEY` do backend | `luxclin-local-key` | aviso desligado |
| `NEXT_PUBLIC_REVERB_HOST` | `api.luxclin.app.br` | `localhost` | aviso desligado |
| `NEXT_PUBLIC_REVERB_PORT` | `443` | a `FORWARD_REVERB_PORT` do `.env` do backend: `8080` por padrão, outra numa worktree | `80` em `ws`, `443` em `wss` |
| `NEXT_PUBLIC_REVERB_SCHEME` | `https` | `http` | `https` |

- **Entram no build.** O valor fica embutido no JavaScript do navegador e não é lido em runtime:
  mudar qualquer uma das quatro pede uma imagem nova. Não vão no `WEB_ENV`.
- **A chave anda com o backend.** Trocar a `REVERB_APP_KEY` pede publicar o front junto, com a
  `NEXT_PUBLIC_REVERB_KEY` nova; até lá, o websocket do front é recusado.
- **O primeiro release com o botão "Exportar pacientes" precisa delas definidas.** Sem a chave ou
  sem o host, o front não conecta: a exportação continua funcionando, mas a tela só sabe do fim
  pela consulta ao pedido a cada 15s.

### Secrets e variáveis do repositório

| Nome | Tipo | Conteúdo |
|---|---|---|
| `DEPLOY_SSH_KEY` | secret | chave privada do usuário de deploy |
| `WEB_ENV` | secret | o `web.env` inteiro, com `API_URL` |
| `DEPLOY_HOST` | variável | IP ou nome da VPS |
| `DEPLOY_USER` | variável | usuário de deploy na VPS |
| `DEPLOY_PORT` | variável, opcional | porta do SSH; padrão `22` |
| `DEPLOY_PATH` | variável | diretório do `docker-compose.prod.yml` na VPS |
| `DEPLOY_KNOWN_HOSTS` | variável | linhas do `ssh-keyscan` da VPS, conferidas contra o fingerprint do provedor |
| `DEPLOY_RUNS_ON` | variável, opcional | label do runner; vazia, `ubuntu-latest` |
| `SENTRY_AUTH_TOKEN` | secret, opcional | token de envio de source maps, montado como build secret ([documento 11](11-observabilidade.md#source-maps-no-build)) |
| `NEXT_PUBLIC_SENTRY_DSN` | variável, opcional | DSN do navegador, build arg ([documento 11](11-observabilidade.md#variáveis-e-secrets)) |
| `SENTRY_ORG` | variável, opcional | organização do Sentry, build arg |
| `SENTRY_PROJECT` | variável, opcional | projeto do Sentry, build arg |
| `NEXT_PUBLIC_REVERB_KEY` | variável | chave do app no Reverb, a `REVERB_APP_KEY` do backend, build arg ([aviso em tempo real](#aviso-em-tempo-real-no-build)) |
| `NEXT_PUBLIC_REVERB_HOST` | variável | host do websocket, `api.luxclin.app.br`, build arg |
| `NEXT_PUBLIC_REVERB_PORT` | variável | porta do websocket, `443`, build arg |
| `NEXT_PUBLIC_REVERB_SCHEME` | variável | `https`, build arg |

## O que o front não faz

- **Não copia a pilha.** O `deploy/` e o `docker-compose.prod.yml` chegam à VPS pelo pipeline do
  backend; o do front só chama o `write-env.sh` e o `deploy.sh` que já estão lá. Por isso o
  pipeline do backend precisa ter rodado antes do primeiro deploy do front.
- **Não fala com a API pela internet.** O `API_URL=http://nginx:8080` é a rede interna do Compose: o
  listener `8080` do nginx não é publicado para fora.
- **Não tem health próprio.** O `deploy.sh web` testa a página inicial pelo nginx (2xx ou 3xx); a
  recusa de boot acima é o que faz uma config sem `API_URL` reprovar nesse teste.

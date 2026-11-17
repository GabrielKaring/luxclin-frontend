# 2. BFF proxy e o cliente `api()`

## O problema

O backend (Laravel/Passport) exige `Authorization: Bearer <token>` em toda chamada. Se o
navegador chamasse a API diretamente, o token precisaria viver em algum lugar acessível ao
JavaScript (`localStorage`, variável em memória) — exatamente onde um XSS consegue roubá-lo. Além
disso, cada componente teria que conhecer a URL do backend e lidar com expiração de token.

## A decisão: o Next.js é o BFF (Backend for Frontend)

O navegador **nunca fala com o Laravel**. Toda chamada de dados vai para o próprio Next
(`/api/proxy/...`), e um route handler encaminha ao backend **injetando o token no servidor**.

### O route handler proxy — `src/app/api/proxy/[...path]/route.ts`

```ts
const { path } = await params;                       // params é async no Next 15

if (!isAllowedPath(path)) {                              // só api/v1/..., sem segmento ".", ".." ou vazio
  return new NextResponse(null, { status: 404 });
}
if (WRITE_METHODS.has(req.method) && !isSameOriginWrite(req)) {   // POST, PUT, PATCH, DELETE
  return new NextResponse(null, { status: 403 });
}

const targetUrl = `${apiUrl()}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

const store = await cookies();
const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

const clientIp = trustedClientIp(req.headers);           // lido antes da limpeza abaixo

const headers = new Headers(req.headers);
headers.delete("host");
for (const header of CLIENT_CONTROLLED_HEADERS) {        // forwarded, x-forwarded-*, x-real-ip, ...
  headers.delete(header);
}
if (clientIp) {
  headers.set("x-forwarded-for", clientIp);
}
if (accessToken) {
  headers.set("Authorization", `Bearer ${accessToken}`);
}

const timeout = new AbortController();                   // 50 s até o cabeçalho da API
const timer = setTimeout(() => timeout.abort(...), API_RESPONSE_TIMEOUT_MS);

try {
  response = await fetch(targetUrl, { method: req.method, headers, body: ..., duplex: "half", signal: timeout.signal });
} catch (error) {
  console.error(`[proxy] falha ao chamar a API em ${req.method} /<caminho>: <causa>`);
  return NextResponse.json({ error: true, code: "API_UNAVAILABLE", message: "..." }, { status: 502 });
} finally {
  clearTimeout(timer);
}
return new NextResponse(response.body, { status: response.status, headers: response.headers });
```

Pontos de projeto:

- **Só a API versionada passa.** O handler encaminha apenas caminhos que começam por `api/v1/`; o
  resto (`up`, `oauth/token`, `api/patients`, `api/v2/...`) responde **404** sem chamar o backend.
  Segmento `.`, `..` ou vazio também dá 404: o `fetch` normaliza `..` na URL, e
  `api/v1/x/../../../up` sairia do prefixo depois da checagem.
- **Escrita só da própria origem.** `POST`, `PUT`, `PATCH` e `DELETE` exigem
  `Sec-Fetch-Site: same-origin`. Quando o navegador não manda esse header, vale o `Origin`, que
  precisa ter o mesmo host do header `Host` da requisição. Qualquer outro caso (`cross-site`,
  `same-site`, `none`, `Origin` de outro host, `Origin: null` ou nenhum dos dois) responde **403**
  sem chamar o backend. O cookie de sessão é `SameSite=Lax` (documento 5), e esta regra fecha o que
  sobra: um formulário de subdomínio irmão (`same-site`) e um cliente que não manda header nenhum.
  `GET` não é conferido: leitura não muda estado, e a navegação de outra origem não lê a resposta.
- Toda recusa (404 e 403) vem **antes** de ler o cookie e do `fetch`: o backend nunca vê a tentativa.
- O token sai de um **cookie httpOnly** (documento 5) — o JavaScript do navegador não tem como
  lê-lo; só o servidor Next enxerga.
- O handler é **transparente**: repassa método, query string, body (streaming com
  `duplex: "half"`) e devolve status e headers do backend como vieram. Um único handler exporta
  `GET/POST/PUT/PATCH/DELETE`.
- `headers.delete("host")` evita que o backend receba o host do Next e se confunda em geração de
  URLs/validações.
- Os headers que o navegador consegue forjar e que o backend leria como origem da requisição
  (`CLIENT_CONTROLLED_HEADERS`: `forwarded`, `x-forwarded-for`, `x-forwarded-host`,
  `x-forwarded-port`, `x-forwarded-prefix`, `x-forwarded-proto`, `x-real-ip` e os equivalentes
  de CDN) são **apagados** antes de encaminhar. O único que volta é
  `x-forwarded-for`, reescrito com o IP do cliente que o próprio Next resolveu (seção abaixo).
- Cada segmento do caminho passa por `encodeURIComponent` antes de montar a URL da API: o Next
  entrega os segmentos já decodificados, e um `%2F` ou `%3F` vindo do navegador voltaria a ser `/` ou
  `?` e mudaria a rota ou a query que a API recebe.
- O endereço da API vem de `apiUrl()`, só no servidor (seção abaixo). O navegador não conhece o
  endereço do Laravel.

### O endereço da API: `API_URL`, lida em runtime

`API_URL` é variável **só de servidor**, lida em runtime, e o único ponto de leitura é `apiUrl()`
(`src/shared/lib/api-url.ts`, marcado com `server-only`). Todo `fetch` do servidor para o backend
passa por ela: o proxy, o `serverApi` (`src/shared/api/server.ts`), as Server Actions de
`features/auth` e `features/onboarding` e a renovação em `src/shared/lib/auth-tokens.ts`.

| Situação | O que `apiUrl()` devolve |
|---|---|
| `API_URL` definida | o valor, sem os espaços das pontas |
| ausente, vazia ou só espaços, com `NODE_ENV=production` | lança `API_URL não definida: o front não sobe em produção sem o endereço da API` |
| ausente, vazia ou só espaços, fora de produção | `http://localhost:8000` |

Por ser lida em runtime e nunca entrar no bundle, a mesma imagem serve a qualquer ambiente: o
endereço chega pelo ambiente do container, não pelo build. Em produção ele é `http://nginx:8080`,
o listener que o nginx abre só na rede interna do Compose para a API inteira (o `web.env` e o
deploy estão no [documento 10](10-imagem-e-deploy.md)). Em produção a falta da variável não espera a
primeira requisição: o `register()` de `src/instrumentation.ts` chama `apiUrl()` no boot e encerra o
processo (documento 10).

### API fora do ar: 502 `API_UNAVAILABLE`

Quando o `fetch` para a API falha (conexão recusada, DNS, API inalcançável ou o prazo vencido), o
proxy não deixa o erro subir como 500 com stack. Ele responde **502** com o corpo de erro que o
cliente já entende:

```json
{ "error": true, "code": "API_UNAVAILABLE", "message": "Não foi possível falar com o servidor. Tente novamente em instantes." }
```

- **Prazo de 50 s até o cabeçalho** (`API_RESPONSE_TIMEOUT_MS`): o `AbortController` aborta o
  `fetch` se a API não começar a responder nesse tempo, e o timer é limpo no `finally`. O prazo
  cobre só a chegada do cabeçalho; o corpo de uma resposta que já começou segue em streaming sem
  prazo.
- **Uma linha de log por falha**, com `console.error`, sem stack:
  `[proxy] falha ao chamar a API em <MÉTODO> /<caminho>: <causa>`. A causa é o código do erro de
  rede (`ECONNREFUSED`, `ENOTFOUND`) ou `sem resposta em 50000 ms`. Caminho e causa passam por
  `loggable()`, que codifica caracteres de controle e separadores de linha: um caminho forjado não
  injeta linha falsa no log.
- **O navegador não recebe detalhe**: nem endereço, nem código de erro de rede, só a mensagem fixa.
- **Resposta da API não é falha**: um 4xx ou 5xx que o backend devolveu, inclusive o 504 do nginx
  interno, é repassado pelo proxy como veio. O 502 é só para quando nenhuma resposta chegou.
- **Quem esconde o texto de 5xx é o cliente.** No navegador, o `api()` não trata 502 como sessão
  expirada: não chama o refresh nem leva ao `/login`. O corpo de erro é lido por `errorBody`
  (`src/shared/api/parseApiError.ts`), que passa por `displayableErrorBody`: em todo status a partir
  de 500 ele descarta `message` e `details` e mantém o `code`. A tela mostra então a mensagem
  do próprio hook (ou o fallback de `parseApiError`), e não o texto cru do servidor. A exceção é
  o 502 `API_UNAVAILABLE`: a mensagem que aparece é a constante `API_UNAVAILABLE_MESSAGE` do
  próprio front
  (`src/shared/lib/api-unavailable.ts`), nunca a que veio no corpo. A regra completa está no
  [documento 3](03-dados-estado.md#erro-de-api-se-identifica-pelo-code).

## IP do cliente: login e BFF

### Por que o Next repassa o IP

O backend aplica tetos por IP nas rotas que aceitam tentativa sem sessão: login,
`forgot-password`, `onboarding/resend`, `portal/register`, `register-clinic` e o piso por IP das
trocas de credencial (`set-password` e `reset-password`, que passam pelo BFF). Como quem fala com o Laravel
é sempre o servidor Next, sem repasse o backend veria um único IP para todo mundo, e um cliente
esgotaria o teto de todos. O teto das rotas autenticadas é por usuário, não por IP, e não depende
de nada desta seção.

### Quem repassa e quem não repassa

Repassam o IP:

- **Login**, que é Server Action: `signInAction` (`src/features/auth/actions/index.ts`) chama
  `POST /api/v1/auth/login` direto do servidor, **sem passar pelo BFF**, e manda o IP em
  `X-Forwarded-For`.
- **O route handler do proxy**, por onde passa toda chamada do navegador: ele apaga os headers
  controláveis pelo cliente e grava `x-forwarded-for` só com o IP resolvido.
- **A abertura da sessão do onboarding**: `startOnboardingSessionAction`
  (`src/features/onboarding/actions/index.ts`, Server Action) lê os headers da requisição com
  `headers()` de `next/headers` e chama `POST /api/v1/onboarding/session` com o IP em
  `X-Forwarded-For`.
- **A renovação de sessão**: `refreshAuthTokens(refreshToken, requestHeaders)`
  (`src/shared/lib/auth-tokens.ts`) chama `POST /api/v1/auth/refresh` com o IP em
  `X-Forwarded-For`. Quem chama passa os headers da própria requisição: o middleware
  (`src/shared/lib/proxy.ts`), o `GET /api/auth/session-expired` e o
  `POST /api/auth/refresh-token`.

Todos tiram o IP de `trustedClientIp` (`src/shared/lib/client-ip.ts`), o único lugar que decide
qual é o IP do cliente. Quando ele devolve `null`, o header simplesmente não vai.

Também falam com o backend direto do servidor, sem BFF e sem IP, as chamadas autenticadas: o
`serverApi` dos server components (`src/shared/api/server.ts`), o `/api/v1/me` dentro do
`signInAction` e o logout do `signOutAction`. O teto delas é por usuário, então a falta do IP não
muda nada.

### O hop mais próximo, não o primeiro

`x-forwarded-for` é uma lista: cada proxy acrescenta ao fim o endereço de quem falou com ele. O
**primeiro** valor é o que veio do navegador, e o navegador escreve ali o que quiser. O **último**
(o hop mais próximo) foi escrito pelo proxy imediatamente antes do Next, e é o único que o cliente
não controla. Por isso `trustedClientIp` lê o último, tira a porta (`203.0.113.7:51234`,
`[2001:db8::1]:443`) e devolve `null` se o que sobra não é um IP.

### O que o Next faz quando o header não vem

O servidor do Next preenche o header antes de a aplicação vê-lo, com o equivalente a isto
(`node_modules/next/dist/server/base-server.js`, Next 15.5.28):

```js
req.headers['x-forwarded-for'] ??= originalRequest?.socket?.remoteAddress;
```

Duas consequências:

- Header ausente quase não acontece: sem `x-forwarded-for`, a aplicação recebe o endereço da
  conexão.
- Um proxy na frente que **não acrescenta** o header faz o Next preenchê-lo com o IP do proxy. O
  hop mais próximo passa a ser o proxy, igual para todos os clientes, e todo mundo cai no mesmo
  balde dos tetos por IP. Nada é recusado por isso: o teto só passa a valer para todos juntos.

### O pré-requisito de topologia

A resolução só é confiável com **exatamente um proxy confiável** na frente do Next, que
**acrescenta** o IP do cliente ao `x-forwarded-for`. Fora disso:

- **sem proxy**, o `??=` só preenche quando o header não vem; se o navegador mandar um, ele fica, e
  o hop mais próximo é o que o navegador escreveu;
- **proxy que repassa o header sem acrescentar** deixa o hop mais próximo nas mãos do navegador
  pelo mesmo motivo;
- **proxy que não envia o header** produz o balde único descrito acima;
- **dois proxies em série** fazem o hop mais próximo ser o endereço do primeiro proxy.

A configuração do proxy (nginx) está na seção 14.5 do `docs/deploy.md` do repositório do backend. O
lado do Laravel, com a regra do `TRUSTED_PROXIES` e a linha do nginx que acrescenta o IP do cliente
(`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`), está na seção 14.6 do mesmo
arquivo, "IP do cliente e `TRUSTED_PROXIES`". Nenhum dos dois é repetido aqui.

### O piso por IP do onboarding e do refresh

O teto principal de `onboarding/session` e de `refresh` no backend é pela chave do token; o piso
por IP vem por baixo dele.

| Rota | Limiter no backend | Teto principal | Piso por IP |
|---|---|---|---|
| `onboarding/session` | `credential-exchange` | 20 por hora por token do convite | 30 por minuto e 200 por hora |
| `refresh` | `token-refresh` | 30 por minuto por sessão (o refresh token) | 600 por minuto |

Os números são os padrões de `config/auth.php` do backend (`credential_throttle`), ajustáveis por
variável de ambiente. Sem `X-Forwarded-For`, o backend contaria o piso no IP do Next, **um balde
único para a instalação inteira**, somando todos os clientes. Por isso as duas chamadas repassam
o IP do hop confiável, como o login, e o piso passa a ser por cliente, igual ao de `set-password` e
`reset-password`, que chegam pelo BFF.

### O aviso `[client-ip]` no log

Quando a proteção por origem está degradada, `trustedClientIp` escreve uma linha com
`console.warn` no stdout do servidor Next:

```text
[client-ip] camada de proteção por origem degradada: <motivo>. Ver docs/arquitetura/02-bff-proxy-api.md
```

| Motivo | Quando | O que `trustedClientIp` devolve |
|---|---|---|
| `header x-forwarded-for ausente` | O Next não preencheu o header (raro, ver acima) | `null` |
| `hop mais próximo de x-forwarded-for não é um IP válido` | O último valor da lista, sem porta, não é IP | `null` |
| `hop mais próximo de x-forwarded-for é loopback ou rede privada` | Só com `NODE_ENV=production`. O hop mais próximo está em `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` ou `fe80::/10`, inclusive na forma IPv4 mapeada (`::ffff:127.0.0.1`). Quase sempre é o IP do próprio proxy, que não acrescentou o header | o próprio IP, sem mudança |

Regras do aviso:

- **A requisição nunca é recusada** e a resolução do IP é a mesma com ou sem aviso.
- **No máximo uma linha a cada 5 minutos por processo**, contando os três motivos juntos: a linha
  mostra o primeiro motivo da janela, e os que ocorrerem depois dentro dela são descartados, sem
  fila. Um motivo só sai de novo se voltar a acontecer depois que a janela venceu.
- A linha **não traz o valor do header nem o IP**, só o motivo.
- O motivo "interno" fica desligado fora de produção porque, rodando local, tudo é loopback.

## O túnel do Sentry: `/monitoring`

O SDK do navegador envia os eventos para `/monitoring` na própria origem (`tunnel` em
`src/shared/lib/sentry-browser.ts`), e o route handler `src/app/monitoring/route.ts` repassa ao
ingest do Sentry. Ele não é um relay aberto: só encaminha o envelope cujo DSN, no cabeçalho do
envelope, tem o **host e o projeto** do `NEXT_PUBLIC_SENTRY_DSN`. O destino é montado a partir do
DSN configurado (`https://<host>/api/<projeto>/envelope/`), nunca do que veio no corpo, e o corpo
segue intacto. DSN de outro host ou projeto, envelope sem DSN, corpo que não é envelope ou o front
sem `NEXT_PUBLIC_SENTRY_DSN` respondem **400** sem chamar o Sentry. O corpo é lido em stream até
1 MiB (1.048.576 bytes, inclusive); acima disso a leitura para e a resposta é **413**, sem chamar
o Sentry. O ingest tem 5 s para responder; sem resposta, ou com falha de rede, o túnel responde
**502**. Quando o ingest responde, o status volta ao navegador com `Retry-After` e
`X-Sentry-Rate-Limits`, que o SDK usa para segurar o envio quando há limite. O resto do túnel
(fora do middleware, sem cookie) está no [documento 11](11-observabilidade.md#o-túnel-monitoring).

## O cliente `api()` — `src/shared/api/client.ts`

No lado do navegador, **toda** chamada usa `api()` (nunca `fetch()` direto):

```ts
import { api } from "@/shared/api";
const response = await api("/api/proxy/api/v1/patients");
```

O que ele acrescenta sobre o `fetch`:

1. `credentials: "include"` sempre — os cookies de sessão acompanham a requisição.
2. **Refresh transparente em 401**: se o backend responde 401, o cliente chama
   `POST /api/auth/refresh-token`, renova os cookies e **repete a requisição original uma vez**
   (`retry = false` na repetição, sem loop infinito). O caminho é **relativo**, na mesma origem
   da página: nenhum domínio entra no bundle no build, e a imagem não fica presa a um endereço.
3. **Single-flight anti-corrida** (`refreshPromise`): se cinco queries recebem 401 ao mesmo tempo,
   apenas **uma** dispara o refresh e as outras aguardam a mesma promise. Sem isso, cinco refreshes
   paralelos invalidariam os tokens uns dos outros.
4. O desfecho da falha depende de quem falhou. Só o `401` da rota interna é sessão morta
   (`SessionExpiredError`) e leva o cliente a `/login`. Backend indisponível (`503`) ou fora do
   contrato (`502`) sobem como erro comum: a tela mostra a falha e **ninguém é deslogado**.

## A regra que decorre disso

**Componente nunca vê 401 e nunca conhece token.** Tratamento de autenticação em componente/hook
é sinal de que algo furou a camada — o lugar certo é o `api()` (navegador) e o proxy (servidor).
Por isso `fetch()` nativo em código de feature é proibido: ele silenciosamente perde o refresh, a
fila e o redirect.

## O caminho completo de uma chamada

```
useQuery (features/patients/hooks/usePatients.ts)
  → api("/api/proxy/api/v1/patients")                [src/shared/api/client.ts]
  → route handler do proxy                            [src/app/api/proxy/[...path]/route.ts]
      lê cookie httpOnly → injeta Bearer → encaminha
  → Laravel (auth:api → tenant scope → resposta)
  ← resposta repassada intacta ao navegador
```

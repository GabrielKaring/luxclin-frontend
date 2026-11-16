# 11. Observabilidade: erros no Sentry

## O problema

Um erro no servidor do Next ou no navegador do usuário não deixava rastro fora do log do container e
do console de quem estava na tela. O front manda esses erros a um projeto próprio no Sentry, com a
stack legível pelos source maps, e sem nenhum dado pessoal ou de sessão: o produto lida com dados de
pacientes, e o token de sessão vive em cookie.

Tudo depende de configuração. Sem DSN o SDK não inicializa, nada é enviado e o front sobe como antes;
sem token de build o source map não é enviado e o build segue verde.

## Onde o SDK liga

| Lado | Arquivo | DSN | Quando é lido |
|---|---|---|---|
| Servidor (Node), inclusive o middleware | `src/instrumentation.ts` | `SENTRY_DSN` | em runtime, no boot, depois da validação de `API_URL` |
| Navegador | `src/instrumentation-client.ts` | `NEXT_PUBLIC_SENTRY_DSN` | no build: o valor fica embutido no JavaScript enviado ao navegador |

- **DSN vazio ou só com espaços desliga.** Os dois arquivos fazem `trim()` e só chamam `Sentry.init`
  quando sobra valor.
- **Erro de requisição no servidor.** O `onRequestError` exportado pelo `src/instrumentation.ts` é o
  `captureRequestError` do SDK: erro não tratado em Server Component, route handler ou Server Action
  que propaga vira evento.
- **Erro de renderização no navegador.** `src/app/global-error.tsx` mostra a tela de erro do produto
  (`LuxLoadFailed` com o `LuxRetryButton`) e reporta o erro.
- **Trocar o DSN do navegador pede build novo.** O `NEXT_PUBLIC_SENTRY_DSN` não é lido em runtime; o
  do servidor, sim, e muda com o `web.env`.
- **O DSN não é segredo.** É a chave pública de envio, e por isso o do navegador vai ao bundle. Mesmo
  assim ele não é escrito em arquivo versionado: o valor vive só nas variáveis abaixo.

## O que não sai: o filtro de PII

`src/shared/lib/sentry-scrub.ts` é compartilhado entre servidor e navegador e entra em
`beforeSend` e `beforeBreadcrumb`. A coleta automática do SDK fica toda desligada (`dataCollection`:
dados do usuário, cookies, headers, corpos, query string e variáveis da stack).

Sobre cada evento e breadcrumb, o filtro:

- apaga `user` e reduz `request` ao método e à URL;
- tira query string e fragmento de toda URL e troca segmento numérico ou uuid por `:id`
  (`/patients/123` vira `/patients/:id`); vale para a URL da requisição, a `transaction`, as chaves
  com `url` ou `path` em qualquer parte do nome e as chaves de nome exato `from` ou `to` (sem
  diferenciar maiúscula: `baseURL` entra, `redirectTo` não);
- remove, em `contexts`, `extra`, `tags` e no `data` do breadcrumb, as chaves `token`, `search`,
  `cookie`, `cookies`, `authorization`, `access_token`, `refresh_token`, `session_retry`,
  `query_string`, `http.query` e `http.fragment`;
- troca o valor de `token=` e `search=` por `[Filtered]` em texto livre (mensagem, valor da exceção e
  mensagem do breadcrumb).

Limite conhecido: em texto livre, um id dentro de um caminho (por exemplo, numa mensagem de erro que
cite a URL) não vira `:id`; só os parâmetros `token` e `search` são filtrados ali.

## O que não é evento: erro de negócio

No navegador, o `beforeSend` de `src/shared/lib/sentry-browser.ts` descarta antes do filtro o que o
produto já trata na tela:

| Erro | Origem |
|---|---|
| `HttpLoadError` com status 4xx | `src/shared/lib/http-error.ts` |
| `PayloadError` | `src/shared/lib/http-error.ts` |
| restrição de acesso reconhecida por `accessRestriction` | `src/shared/lib/http-error.ts` |
| `SessionExpiredError` | `src/shared/api/client.ts` |
| requisição abortada (`AbortError`) | navegador |

5xx da API e qualquer outro erro não tratado continuam virando evento.

## A API fora do ar no proxy do BFF

Quando o `fetch` do proxy (`src/app/api/proxy/[...path]/route.ts`) não recebe resposta da API (502
`API_UNAVAILABLE` ou o timeout), além do log no stderr sai um evento "Proxy sem resposta da API" com o
método HTTP e a causa nas tags. O caminho e a query não vão ao evento: a URL do proxy carrega id de
paciente e termo de busca.

## O túnel `/monitoring`

O navegador não fala direto com o `ingest.us.sentry.io`: o SDK envia para `/monitoring` na mesma
origem (`tunnel` em `src/shared/lib/sentry-browser.ts`), e o route handler
`src/app/monitoring/route.ts` repassa o envelope ao Sentry. Bloqueador de anúncio não derruba o
envio. O `tunnelRoute` do `withSentryConfig` não é usado: o rewrite dele repassava envelope de
qualquer projeto do Sentry SaaS.

- **Só o projeto do front.** O handler lê o DSN do cabeçalho do envelope e só encaminha quando o
  host e o projeto são os do `NEXT_PUBLIC_SENTRY_DSN`; o destino sai do DSN configurado, nunca do
  corpo. O resto responde 400 sem chamar o Sentry
  ([documento 2](02-bff-proxy-api.md#o-túnel-do-sentry-monitoring)).
- **Fora do middleware.** O `matcher` de `src/middleware.ts` exclui `monitoring`: o túnel não exige
  sessão nem redireciona para o login.
- **`credentials: "omit"`.** O transporte do navegador envia sem cookie
  (`transportOptions.fetchOptions` em `src/shared/lib/sentry-browser.ts`). O handler também não
  repassa header do navegador ao ingest: só o corpo segue.
- **IP do cliente.** O handler não repassa o `X-Forwarded-For`, então o ingest vê o IP do servidor
  do front. O evento sai com `infer_ip: never`, e **Prevent Storing of IP Addresses** no projeto
  (abaixo) continua sendo a garantia.

## Source maps no build

O `withSentryConfig` (`@sentry/nextjs/config`) liga a geração de source maps no `next build`
(webpack): `hidden-source-map` no cliente, sem o comentário `sourceMappingURL` nos chunks, e
`source-map` no servidor e no edge. Cada chunk recebe um debug ID, e é por ele que o Sentry associa o
erro ao source map enviado; o build não precisa criar release.

| Situação | O que acontece |
|---|---|
| Sem `SENTRY_AUTH_TOKEN` (CI, build local, deploy antes do secret existir) | o plugin avisa "No auth token provided" três vezes (Node.js, Edge, Client), não envia nada e o build passa |
| Com token, `SENTRY_ORG` e `SENTRY_PROJECT` | os três builds enviam os source maps ao projeto |
| Envio recusado (token inválido, Sentry fora do ar) | o plugin loga o erro e o build passa; o deploy não depende do Sentry |

Os `.map` nunca chegam à imagem, com ou sem envio:

- **Cliente:** `deleteSourcemapsAfterUpload: true` faz o SDK apagar os `.map` de `.next/static`
  depois do passo de envio, mesmo quando ele foi pulado por falta de token.
- **Servidor e edge:** o SDK não apaga os `.map` de `.next/server`, e o `standalone` os copiaria para
  a imagem (66 arquivos quando medido). O `Dockerfile` apaga todo `*.map` de `.next` no
  mesmo `RUN` do build, antes de o estágio `runtime` copiar `.next/standalone` e `.next/static`.

O `telemetry: false` desliga a telemetria do próprio plugin, e os `webpack.autoInstrument*` ficam
desligados: o SDK não envolve Server Actions, middleware nem rotas do App Router com tracing.

### O token no `Dockerfile`

```dockerfile
RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN \
    npm run build \
    && find .next -name '*.map' -type f -delete
```

O token entra como build secret do BuildKit, montado só durante esse `RUN`: não é `ARG` nem `ENV`, e
não fica nas camadas, no ambiente nem no histórico da imagem. Sem o secret, a
variável não existe e o build segue sem envio. `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG` e
`SENTRY_PROJECT` são `ARG` do estágio `build`, e o estágio `runtime` não os herda.

O secret não entra na chave do cache do BuildKit, e os `ARG` entram. Criar só o `SENTRY_AUTH_TOKEN`
num commit cujo contexto não mudou reaproveita o build do cache, sem envio; o primeiro deploy com
mudança de código ou de uma das três variáveis envia. O mesmo vale para um build cujo envio foi
recusado (token inválido, Sentry fora do ar): ele também fica no cache, e os deploys seguintes sem
mudança de código o reaproveitam sem tentar enviar de novo.

Para gerar a imagem localmente com envio (o token num arquivo fora do repositório):

```bash
docker build \
  --secret id=sentry_auth_token,src=<arquivo com o token> \
  --build-arg SENTRY_ORG=luxclin \
  --build-arg SENTRY_PROJECT=luxclin-frontend \
  --build-arg NEXT_PUBLIC_SENTRY_DSN=<DSN do projeto> \
  -t luxclin-frontend .
```

## Variáveis e secrets

| Nome | Tipo | Onde vive | Lido em |
|---|---|---|---|
| `SENTRY_DSN` | variável de runtime | linha do secret `WEB_ENV`, que vira o `web.env` na VPS | boot do servidor |
| `NEXT_PUBLIC_SENTRY_DSN` | variável do repositório no GitHub | `vars.NEXT_PUBLIC_SENTRY_DSN`, `build-args` do `deploy.yml` | `next build` |
| `SENTRY_ORG` | variável do repositório no GitHub | `vars.SENTRY_ORG`, valor `luxclin` | `next build` |
| `SENTRY_PROJECT` | variável do repositório no GitHub | `vars.SENTRY_PROJECT`, valor `luxclin-frontend` | `next build` |
| `SENTRY_AUTH_TOKEN` | secret do repositório no GitHub | `secrets.SENTRY_AUTH_TOKEN`, `secrets` do `deploy.yml` (id `sentry_auth_token`) | `next build` |

Os dois DSN são o mesmo valor, o DSN do projeto `luxclin-frontend`. O `ci.yml` não recebe nenhum
deles: o `next build` do CI roda sem DSN e sem token.

No `web.env`, ao lado de `API_URL`:

```dotenv
API_URL=http://nginx:8080
SENTRY_DSN=<DSN do projeto luxclin-frontend>
```

## No Sentry, fora do código

- **Organização e projeto.** Organização `luxclin`, região us; projeto `luxclin-frontend`
  (plataforma Next.js), separado do `luxclin-backend`.
- **Prevent Storing of IP Addresses.** Em Project Settings, Security & Privacy, do projeto
  `luxclin-frontend`: ligado. É o que garante que o IP repassado pelo túnel não é guardado.
- **Token de build.** Um Organization Auth Token da organização `luxclin`, guardado só no secret
  `SENTRY_AUTH_TOKEN`. Nunca no repositório, no `web.env` ou em build arg.
- **Não rode o `@sentry/wizard`.** Ele reescreve `next.config.ts`, `instrumentation.ts`,
  `instrumentation-client.ts` e `global-error.tsx` e liga `sendDefaultPii`, o que desfaz o filtro
  acima.

## Tamanho da imagem

Medido com `docker build` local sem token e `docker image inspect` (tamanho descomprimido):

| Imagem | Tamanho | Comprimido |
|---|---|---|
| sem Sentry (`develop` antes desta mudança) | 287.623.392 bytes (288 MB) | 68,2 MB |
| com Sentry e source maps, sem `.map` | 298.754.897 bytes (299 MB) | 70 MB |

O aumento é de 11.131.505 bytes (10,6 MiB) descomprimido e 1,8 MB comprimido, quase todo do SDK. A
geração de source maps em si acrescenta 54 KB (os debug IDs nos chunks). Sem a remoção dos `.map` do
servidor, a imagem iria a 322 MB.

## O que fica de fora

- **Alertas e uptime.** Este documento cobre só o envio de erros; quem é avisado e quando não é
  configurado aqui.
- **Performance e replay.** Nenhum dos inits define `tracesSampleRate` nem a integração de replay:
  o front não envia transações nem gravação de sessão.

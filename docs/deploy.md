# Deploy do frontend

Este arquivo é a porta de entrada: diz o que o front publica e onde está cada parte. O detalhe mora
em dois documentos, e não é repetido aqui.

## O que o front publica

- **Uma imagem:** `ghcr.io/gabrielkaring/luxclin-frontend`, com o build `standalone` do Next e uma
  tag só, o SHA completo do commit.
- **Publicada pela `main`:** o `.github/workflows/deploy.yml` roda quando o CI termina verde num
  push da `main`, constrói a imagem, grava o `web.env` na VPS e chama o `deploy.sh` da pilha, com
  rollback quando o health não responde.
- **Uma variável obrigatória:** `API_URL`, só de servidor e lida em runtime, aponta para
  `http://nginx:8080`, a rede interna do Compose. Sem ela o servidor não sobe em produção
  (`src/instrumentation.ts`).
- **Sentry opcional:** `SENTRY_DSN` no `web.env` liga o envio de erros do servidor; no build,
  `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT` (variáveis do GitHub) e o secret
  `SENTRY_AUTH_TOKEN` ligam o navegador e o envio de source maps. Sem nenhum deles o front sobe e
  publica igual.
- **Aviso em tempo real no build:** `NEXT_PUBLIC_REVERB_KEY`, `NEXT_PUBLIC_REVERB_HOST`,
  `NEXT_PUBLIC_REVERB_PORT` e `NEXT_PUBLIC_REVERB_SCHEME` (variáveis do GitHub) ligam o websocket do
  Reverb. Entram no build, então mudar qualquer uma pede uma imagem nova, e trocar a chave pede
  publicar o front junto com o backend. O primeiro release com o botão "Exportar pacientes" precisa
  delas definidas; sem a chave ou sem o host, o aviso fica desligado e a tela consulta o pedido a
  cada 15s. Os valores estão no [documento 10](arquitetura/10-imagem-e-deploy.md#aviso-em-tempo-real-no-build).
- **Atrás do mesmo nginx da API:** o front roda como o serviço `web` da pilha do backend e responde
  em `web.luxclin.app.br`.

## Onde está cada parte

No front, o [documento 10](arquitetura/10-imagem-e-deploy.md): a imagem, o boot recusado sem
`API_URL`, o pipeline, as saídas do `deploy.sh`, a limpeza do GHCR e os secrets do repositório. O
endereço da API lido em runtime está no
[documento 2](arquitetura/02-bff-proxy-api.md#o-endereço-da-api-api_url-lida-em-runtime). O Sentry
(variáveis, secret, source maps e o que ligar no projeto) está no
[documento 11](arquitetura/11-observabilidade.md).

No backend, a seção 14 do [`docs/deploy.md`][deploy-backend], dona da pilha e da VPS:

| Seção | O que tem |
|---|---|
| 14.1 A pilha | os serviços do Compose de produção, o `web` entre eles, e o diretório da pilha |
| 14.5 nginx | os hosts, o proxy de `web.luxclin.app.br` para `web:3000` e o certificado |
| 14.6 IP do cliente e `TRUSTED_PROXIES` | a topologia que faz os tetos por IP contarem por cliente |
| 14.9 VPS nova | do DNS ao primeiro deploy |
| 14.10 Operação | os comandos do dia a dia na VPS, o cron do host e os scripts de manutenção |
| 14.11 Backup e restore | como ligar o backup e como restaurar |
| 14.13 Checklist manual | o que depende de conta, painel ou decisão, e não de código |

[deploy-backend]: https://github.com/GabrielKaring/luxclin-backend/blob/develop/docs/deploy.md

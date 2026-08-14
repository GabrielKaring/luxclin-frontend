# 5. Autenticação e sessão

## O problema

Depois que o backend emite `access_token` (1h) e `refresh_token` (7 dias), o frontend precisa
resolver três coisas: **onde guardar** os tokens sem expô-los a XSS, **como renovar** o access
token expirado sem incomodar o usuário e **como impedir** acesso a rotas privadas sem sessão.

## Onde os tokens vivem: cookies httpOnly

`src/shared/lib/session.ts` define os dois cookies e suas opções:

```ts
export const COOKIE_NAMES = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
} as const;

export const cookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60,
};
```

- **`httpOnly: true`** é a decisão central: o JavaScript do navegador **não consegue ler** os
  cookies. Um XSS pode até disparar requisições, mas não exfiltra os tokens — é por isso que
  `localStorage` está fora de questão.
- **`sameSite: "lax"`** mitiga CSRF nas requisições cross-site; **`secure`** garante HTTPS em
  produção.
- Quem lê os cookies é sempre o **servidor Next**: o proxy BFF para injetar o Bearer
  (documento 2) e o middleware para proteger rotas (abaixo).

## Proteção de rotas: `src/middleware.ts` → `src/shared/lib/proxy.ts`

O `middleware.ts` é fino — delega tudo para a função `proxy()` em `src/shared/lib/proxy.ts`, que
concentra a lógica de sessão de borda:

- **Listas explícitas de rotas**: `AUTH_ROUTES` (`/login`, `/register`, `/set-password`) e
  `PRIVATE_ROUTE_PREFIXES` (`/dashboard`, `/appointments`, `/patients`, ...). Rota privada nova
  precisa entrar na lista — proteção é opt-in declarado, não adivinhação.
- **Sem sessão em rota privada** → redirect para `/login`, limpando cookies órfãos.
- **Access token ausente mas refresh token presente** em rota privada → o middleware tenta
  renovar direto no backend (`POST /api/v1/auth/refresh`); sucesso grava os novos cookies e
  redireciona para a própria URL (a navegação continua como se nada tivesse acontecido).
- **Falha na renovação** → o desfecho depende de quem falhou. Refresh **recusado** pelo backend
  (4xx) é sessão morta: redirect para `/login` limpando os cookies. Backend **indisponível**
  (5xx, timeout, throttle, conexão recusada) redireciona para `/login` **preservando os cookies** —
  o refresh token ainda pode valer quando o backend voltar, e apagá-lo cobraria login novo por
  causa de um blip.
- **Autenticado tentando acessar `/login`** → redirect para `/dashboard` (não faz sentido logar
  duas vezes).
- Assets e `/api/*` são ignorados (`shouldSkipMiddleware` + o `matcher` do `middleware.ts`) — a
  proteção das rotas de API é dos próprios handlers/backend, e rodar middleware em asset é custo
  sem benefício.

## Renovação em dois lugares, de propósito

O refresh acontece em **duas camadas complementares**:

| Camada | Quando atua | Arquivo |
|--------|-------------|---------|
| Middleware | Navegação/SSR — usuário abre uma página com access token expirado | `src/shared/lib/proxy.ts` |
| Cliente `api()` | Chamadas de dados já dentro da SPA que recebem 401 | `src/shared/api/client.ts` |

A rota interna `POST /api/auth/refresh-token` (`src/app/api/auth/refresh-token/route.ts`) faz a
ponte para o cliente: lê o refresh token do cookie (que o JS não pode ler), chama o backend e
regrava os cookies renovados. A resposta **não devolve os tokens** — eles só existem como cookie
httpOnly, e repeti-los no corpo os exporia ao JavaScript sem nenhum consumidor.

Os desfechos da rota distinguem de quem é a falha: `401` limpando os cookies quando a sessão morreu,
`503` com os cookies **intactos** quando o backend está indisponível, e `502` quando ele responde
`2xx` sem os tokens. O cliente `api()` só manda o usuário para `/login` no primeiro caso.

## O fluxo completo

```
Login → backend emite tokens → gravados como cookies httpOnly
  │
  ├─ Navegação: middleware valida/renova antes de renderizar rota privada
  ├─ Dados: api() → proxy BFF injeta Bearer; 401 → refresh transparente → repete
  ├─ Refresh recusado (7 dias expirados / revogado) → cookies limpos → /login
  └─ Backend indisponível → cookies preservados; a sessão volta quando ele voltar
```

O componente de feature não participa de nenhum passo — autenticação é infraestrutura
(documentos 1 e 2), não preocupação de domínio.

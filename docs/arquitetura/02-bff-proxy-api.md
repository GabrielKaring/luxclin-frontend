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
const targetUrl = `${API_URL}/${path.join("/")}${req.nextUrl.search}`;

const store = await cookies();
const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

const headers = new Headers(req.headers);
headers.delete("host");
if (accessToken) {
  headers.set("Authorization", `Bearer ${accessToken}`);
}

const response = await fetch(targetUrl, { method: req.method, headers, body: ..., duplex: "half" });
return new NextResponse(response.body, { status: response.status, headers: response.headers });
```

Pontos de projeto:

- O token sai de um **cookie httpOnly** (documento 5) — o JavaScript do navegador não tem como
  lê-lo; só o servidor Next enxerga.
- O handler é **transparente**: repassa método, query string, body (streaming com
  `duplex: "half"`) e devolve status e headers do backend como vieram. Um único handler exporta
  `GET/POST/PUT/PATCH/DELETE`.
- `headers.delete("host")` evita que o backend receba o host do Next e se confunda em geração de
  URLs/validações.
- `NEXT_PUBLIC_API_URL` só é usada **no servidor** — o navegador não conhece o endereço do Laravel.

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
   (`retry = false` na repetição — sem loop infinito).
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

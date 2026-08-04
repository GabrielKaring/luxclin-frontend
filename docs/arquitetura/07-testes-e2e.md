# 7. Testes E2E com Playwright

## O problema

O gate de qualidade do projeto era `tsc --noEmit` + `eslint`. Os dois verificam **forma**, não
**comportamento**: um formulário pode compilar, passar no lint e mesmo assim nunca exibir a mensagem
de erro que o schema Zod define. Faltava algo que exercitasse a aplicação como o usuário a usa.

A dificuldade é que o Luxclin não é uma SPA. No App Router, uma única tela envolve server components
buscando dados (`serverApi`), server actions submetendo formulários, o middleware decidindo
redirecionamentos e o cliente `api()` chamando o BFF pelo navegador. Um teste que só intercepte
requisições do browser cobriria a última dessas quatro camadas.

## A decisão: um stub HTTP no lugar do backend

Em vez de subir o Laravel/Sail na CI, ou de tentar interceptar tudo pelo navegador, o Playwright
sobe um **servidor HTTP que responde como o backend** e inicia o Next apontado para ele.

```
Playwright (webServer)
├── npm run test:e2e:stub   → stub em :8788
└── npm run dev|start       → Next em :3000, com NEXT_PUBLIC_API_URL=http://localhost:8788
```

Como o Next inteiro acredita que o stub é o backend, **todas as quatro camadas** batem nele: server
components, server actions, middleware e o cliente via `/api/proxy/*`. Sem banco, sem Docker, sem
seed — a suíte roda em ~26s.

### Por que não `page.route` sozinho

`page.route` intercepta apenas requisições que saem do navegador. Uma server action rodando no
servidor Next nunca passa por ele, e o mesmo vale para o middleware. Ele continua em uso, mas para
o que faz bem: **sobrescrever uma resposta específica em um teste**, sem tocar no stub compartilhado.

## O stub — `tests/e2e/stub/`

`server.ts` é um servidor `node:http` com duas tabelas de rotas:

```ts
const routes: Record<string, Handler> = {
  "POST /api/v1/auth/login": ({ body }, res) => { ... },
  "GET /api/v1/me": ({ role }, res) => { ... },
};

const dynamicRoutes = [
  { pattern: /^\/api\/v1\/clients\/[^/]+$/, method: "GET", handler: ... },
];
```

Três helpers definem o formato da resposta, e a escolha entre eles importa — o front quebra se
errar:

| Helper | Corpo | Quando |
|---|---|---|
| `ok(res, data)` | `{ data }` | Maioria dos endpoints |
| `paginated(res, items)` | `{ data, meta }` | Listagens com paginação |
| `raw(res, body)` | corpo cru | Endpoints que devolvem array direto |
| `fail(res, status, code, message, details)` | `{ error, code, message, details }` | Erros padronizados do backend |

`fixtures.ts` guarda os dados canônicos (`CLIENTS`, `PROCEDURES`, `PROFESSIONALS`, `ROOMS`,
`AVAILABILITY`, `APPOINTMENTS`, `MEDICAL_RECORD`…). **Eles precisam refletir o contrato real** dos
tipos em `src/shared/types/` — uma fixture com `name` onde o contrato diz `full_name` produz uma tela
vazia que parece bug de produção e não é.

### Autenticação: o papel viaja no token

O stub não valida assinatura. O token é `e2e.<role>`, e o papel é derivado do header `Authorization`:

```ts
seedAuth(context, { role: "owner" });   // grava access_token=e2e.owner nos cookies
```

Com isso `GET /api/v1/me` responde o usuário daquele papel, o layout privado renderiza o nome certo
na sidebar e o gating por papel (cliente é expulso para `/portal`) funciona de verdade no teste.

## Overrides por teste — `tests/e2e/fixtures/proxy-mock.ts`

Quando um teste precisa de uma resposta que só ele usa — um 409 de conflito, um 422 com erro por
campo — a baseline do stub continua valendo e só aquela rota é sobrescrita **no navegador**:

```ts
await mockProxy(page, {
  "POST api/v1/appointments": { status: 409, body: { conflict: "room", ... } },
});
```

Sem handler correspondente, a requisição é **abortada** de propósito: falha explícita é melhor que
um teste que silenciosamente vaza para a rede. `blockProxy(page)` bloqueia todo I/O ao BFF, útil para
afirmar que uma tela estática não depende de rede.

## Rodando local

```bash
npm run test:e2e            # suíte completa
npm run test:e2e:ui         # modo interativo
npm run test:e2e:report     # abre o último relatório HTML
```

**Se a :3000 já estiver ocupada por outro projeto**, use outra porta:

```bash
E2E_PORT=3001 npm run test:e2e
```

Isso não é preciosismo. Localmente `reuseExistingServer` é `true`, então um `next dev` de outro
projeto na :3000 seria **reaproveitado em silêncio** e a suíte rodaria contra a aplicação errada.
`STUB_PORT` muda a porta do stub (padrão 8788).

## Na CI — `.github/workflows/ci.yml`

Cinco jobs; `quality`, `build` e `e2e-gate` bloqueiam o merge:

| Job | O que faz |
|---|---|
| `quality` | `npm run lint` + `npm run typecheck` |
| `build` | `next build` com a configuração de produção |
| `e2e` | matrix de 3 shards: build apontando para o stub + `npm run test:e2e -- --shard=N/3`, com o relatório de cada shard como artefato |
| `e2e-gate` | agrega os shards e é o check obrigatório |
| `sonarcloud` | análise estática, `continue-on-error`, só em PR |

Três armadilhas resolvidas ali, que reaparecem em qualquer mudança nesse arquivo:

1. **`NEXT_PUBLIC_*` é inlinado em tempo de build.** Apontar o app para o stub exige a variável no
   `next build` do job de E2E — o `env` do `webServer` sozinho não basta.
2. **`NEXT_PUBLIC_APP_URL` precisa casar com a porta do Playwright.**
   `src/features/appointments/actions/index.ts` interpola essa variável para montar uma URL absoluta
   do BFF, sem fallback; se ficar indefinida, vira `undefined/api/proxy/...`.
3. **O nome do job é o nome do required status check.** A proteção da `develop` exige o contexto
   `E2E (Playwright)`. Como um job em matrix sufixa o contexto com o shard, esse nome vive no
   `e2e-gate` — renomear ou remover esse job deixa a PR presa esperando um check que ninguém
   reporta, **e** tira o E2E do gate, porque os contextos dos shards não são obrigatórios. Mudar o
   número de shards é seguro para a proteção, mas ele aparece em três pontos acoplados do
   `ci.yml` — a lista da `matrix`, o `name:` do job e o `--shard=N/3` — e mexer em só um faz o job
   rodar a fração errada da suíte em silêncio. Mexer no `name:` do gate não é seguro.

Com `CI=true`, o `playwright.config.ts` troca `next dev` por `next start`, usa 2 workers e habilita
2 retries. O paralelismo é seguro ali porque a contenção que torna a suíte instável vem da
compilação sob demanda do `next dev`: em dev frio com Turbopack, o primeiro teste de cada rota
compete com o compilador e estoura o timeout de 5s — flaky de timing, não bug. Reproduzindo o
ambiente da CI (build de produção, `CI=true`, sem retries), 1, 2 e 4 workers deram a suíte inteira
verde sem nenhum flaky. O teto de 2 é o número de cores do runner; é o sharding que traz o resto do
ganho. **Localmente o default segue paralelo** — para um veredito de suíte inteira, serialize com
`npm run test:e2e -- --workers=1`.

## Fuso horário

A suíte roda com `timezoneId: "America/Sao_Paulo"` no `use` do config, e o mesmo `TZ` no `webServer` do
Next. **Não repita `test.use({ timezoneId })` em spec novo** — já é global.

O motivo é que o runner da CI é UTC, e em UTC uma data pura (`"2026-07-01"`, o formato de `birth_date`)
formata para o mesmo dia com ou sem a correção de fuso do `formatDate` em `shared/lib/utils.ts`. Sem o
fuso fixo, asserção de data vira tautologia justamente onde ela precisa valer. O `TZ` do servidor casa
com o do browser para que uma data que passe a ser formatada em render de servidor não apareça como
mismatch de hidratação.

## Escrevendo um spec novo

1. Descubra os endpoints que a feature chama (`grep` por `/api/proxy/` nos hooks e componentes) e
   confirme os shapes em `src/shared/types/` e nos schemas da feature.
2. Estenda `server.ts` e `fixtures.ts` com as rotas e dados — atenção a `ok` vs `raw` vs `paginated`.
3. Escreva `tests/e2e/<feature>.spec.ts` derivando as expectativas do **contrato** (o schema Zod, a
   mensagem que a UI promete), não da implementação. Use `mockProxy` só quando precisar de uma
   resposta específica no navegador.
4. Prefira seletores por papel acessível (`getByRole`, `getByLabel`). Cuidado com `getByText` sem
   `exact: true`: "GESTÃO" casa com "Gestão de Clínicas" no cabeçalho da sidebar.

## Fora de escopo, deliberadamente

- **Cobertura por porcentagem.** E2E marca linha executada, não comportamento verificado; um piso
  de % aqui daria uma confiança que o instrumento não sustenta. O backend mede cobertura de verdade,
  com Pest.
- **Upload de fotos (`PhotoUploader`).** A compressão client-side torna o teste dependente de timing,
  com ganho de confiança desproporcional à fragilidade.

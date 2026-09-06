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
npm run test:e2e            # contra o next dev — para iterar em poucos arquivos
npm run test:e2e:prod       # build de produção + next start — para veredito de suíte inteira
npm run test:e2e:ui         # modo interativo
npm run test:e2e:report     # abre o último relatório HTML
```

**Qual dos dois usar.** Para iterar num spec, `test:e2e`: o dev server não paga build. Para um
veredito da suíte inteira, `test:e2e:prod`, que é o mesmo terreno da CI — a instabilidade em paralelo
vem da compilação sob demanda do `next dev`, não da CPU, e desaparece contra o build. Serializar com
`--workers=1` trata o sintoma errado: esconde a causa e multiplica o tempo do veredito.

O `test:e2e:prod` faz o `next build` com `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_APP_URL` apontando para o
stub e a porta do Playwright (as duas variáveis são inlinadas no build — ver armadilhas da CI abaixo)
e roda o Playwright com `E2E_PROD=1`, que troca `next dev` por `next start`. **Efeito colateral:** o
`.next` fica com um bundle que fala com o stub, então um `npm run start` manual depois disso serve um
app apontado para o stub — refaça o build antes de usar o app de verdade.

**Se a :3000 já estiver ocupada por outro projeto**, use outra porta:

```bash
E2E_PORT=3001 npm run test:e2e
```

Isso não é preciosismo. No modo dev `reuseExistingServer` é `true`, então um `next dev` de outro
projeto na :3000 seria **reaproveitado em silêncio** e a suíte rodaria contra a aplicação errada.

No modo prod o reaproveitamento é desligado — **para o Next e para o stub**. O `npm run start` falha ao
subir na porta ocupada, o que é ruído alto e correto; o mesmo vale para o stub, e por um motivo próprio:
um stub que já estava de pé serve as fixtures de antes da última edição. Consequência prática: se você
mantém o `npm run test:e2e:stub` rodando à parte, derrube-o antes do `test:e2e:prod`. `STUB_PORT` muda a
porta do stub (padrão 8788); o `test:e2e:prod` propaga as duas portas para o build.

## Na CI — `.github/workflows/ci.yml`

Sete jobs; `quality`, `build` e `e2e-gate` bloqueiam o merge:

| Job | O que faz |
|---|---|
| `quality` | `npm run lint` + `npm run typecheck` |
| `build` | `next build` com a configuração de produção |
| `build-e2e` | `next build` apontando para o stub, publicado como artefato para os shards |
| `e2e` | matrix de 3 shards: `npm run test:e2e -- --shard=N/3`, com o relatório de cada shard como artefato |
| `e2e-gate` | agrega os shards e é o check obrigatório |
| `contract` | sobe a API real e o stub e roda `npm run test:contract` — ver [o contrato entre o stub e a API real](#o-contrato-entre-o-stub-e-a-api-real) |
| `sonarcloud` | análise estática, `continue-on-error`, só em PR |

Três armadilhas resolvidas ali, que reaparecem em qualquer mudança nesse arquivo:

1. **`NEXT_PUBLIC_*` é inlinado em tempo de build.** Apontar o app para o stub exige a variável no
   `next build` do job de E2E — o `env` do `webServer` sozinho não basta. Em modo dev ele basta, porque
   o Next compila sob demanda com o `process.env` do próprio servidor; por isso as variáveis aparecem
   nos dois lugares, e não é duplicação a ser "limpa".
2. **`NEXT_PUBLIC_APP_URL` precisa casar com a porta do Playwright.** É contra ela que o cliente
   `api()` resolve a rota de renovação de sessão; apontada para outra porta, o refresh disparado pelo
   browser não chega ao route handler e o desfecho de sessão expirada deixa de acontecer.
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
compete com o compilador e estoura o timeout de 5s — flaky de timing, não bug. O teto de 2 é o número
de cores do runner; é o sharding que traz o resto do ganho.

Localmente, `E2E_PROD=1` (o que o `test:e2e:prod` faz) seleciona o mesmo servidor de produção **sem**
passar por `CI=true`, de propósito: o `CI=true` arrastaria `retries: 2` e mascararia flake justamente
na medição que existe para detectá-lo.

## Fuso horário

A suíte roda com `timezoneId: "America/Sao_Paulo"` no `use` do config, e o mesmo `TZ` no `webServer` do
Next. **Não repita `test.use({ timezoneId })` em spec novo** — já é global.

O motivo é que o runner da CI é UTC, e em UTC uma data pura (`"2026-07-01"`, o formato de `birth_date`)
formata para o mesmo dia com ou sem a correção de fuso do `formatDate` em `shared/lib/utils.ts`. Sem o
fuso fixo, asserção de data vira tautologia justamente onde ela precisa valer. O `TZ` do servidor casa
com o do browser para que uma data que passe a ser formatada em render de servidor não apareça como
mismatch de hidratação.

**Exceção:** spec cujo propósito é provar que o fuso da *clínica* manda no que se exibe **deve**
sobrescrever o fuso do dispositivo por `describe`. Sem o override, clínica e dispositivo caem no mesmo
dia e a asserção volta a ser tautologia — o oposto do que a regra protege. É o caso de
`portal-clinic-timezone-display.spec.ts` e `portal-booking-clinic-day.spec.ts`, em que o fuso divergente
é a hipótese sob teste, e não um detalhe de ambiente. Spec de outra feature que só precise de data
estável segue sem override, mesmo quando a data incomoda.

## Probe em Node, quando o browser não observa

Duas specs (`portal-today-at-clinic.spec.ts`, `portal-clinic-timezone.spec.ts`) executam um arquivo de
`tests/unit/*-probe.ts` por `execFileSync(process.execPath, ["--import", "tsx", ...])` e afirmam sobre o
JSON que ele imprime. Existem por dois motivos que o navegador não cobre:

- O `page.clock.setFixedTime` substitui o `Date` global, e sob o Chromium do Playwright o `Intl`
  acompanha esse relógio falso. Em Node não acompanha — é lá que se prova que o helper passa o instante
  explicitamente ao `Intl`, em vez de deixar o `Intl` ler o "agora" por conta própria. Sem o probe,
  reintroduzir esse desvio deixa a suíte verde.
- O transform do Playwright reescreve o JSX de `src/`, então renderizar um componente de produção com
  `renderToStaticMarkup` dentro de uma spec falha: o JSX vira objeto `__pw_type` e o React recusa.

O `tests/unit/tsconfig.json` é obrigatório e entra por `TSX_TSCONFIG_PATH`: o tsconfig da raiz usa
`jsx: "preserve"`, e sem o override o probe morre com `ReferenceError: React is not defined`.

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

## O contrato entre o stub e a API real

O stub é útil porque é rápido, e é perigoso pela mesma razão: nada garante que ele responda como o
Laravel. Um stub que aceita o que a API recusa produz suíte verde e produção quebrada, e a
divergência que originou este trabalho era exatamente essa — o stub parseava corpo de qualquer
`Content-Type`, então uma requisição sem o header passava aqui e falharia lá.

`npm run test:contract` dispara **a mesma requisição** contra os dois e compara as respostas.

```
tests/contract/
├── cases.ts      → os casos declarados: método, caminho, papel, corpo, status esperado
├── fixtures.ts   → o que o setup cria na API, e o id equivalente de cada lado
└── run.ts        → dispara, compara e relata
```

### O que roda antes dos casos

As rotas com vínculo no caminho resolvem o binding **antes** de validar: com um id inexistente tudo
responde 404 e a família inteira passaria sem ser exercitada. Por isso o harness tem uma fase de
setup que cria na própria API, a cada execução: um profissional, uma sala, um cliente, um
procedimento, quatro agendamentos, dois prontuários e um titular do portal registrado pela rota
pública — que é o que dá ao harness uma sessão de papel `client`.

O caso cita a fixture pelo nome, no caminho e no corpo (`/api/v1/records/{draftRecord}`), e **cada
lado resolve para o seu id**: o stub para os ids fixos de `tests/e2e/stub/fixtures.ts`, a API para o
que o setup acabou de criar. É o mesmo arranjo que o token já usava.

Cada execução isola a sua: nomes levam carimbo, o CPF é gerado, o profissional nasce na hora e o
horário sai da grade de funcionamento da clínica, no fuso dela. Rodar duas vezes seguidas contra o
mesmo banco é o teste dessa propriedade.

### O que é comparado

| dimensão | o que pega |
|---|---|
| status HTTP | o óbvio, e é o que sustenta todo o resto |
| envelope da raiz | `data` contra `error`, e **quais chaves** existem na raiz |
| `code` do erro | `VALIDATION_ERROR` contra `RESOURCE_CONFLICT`, etc. |
| chaves de `details` | quais campos foram recusados — não as mensagens |
| chaves de topo de `data` | o formato do recurso devolvido no sucesso |
| chaves de `meta` | paginação e totais |
| media type | `application/json` contra `text/csv` |
| forma do `Content-Disposition` | o nome do arquivo, com o `YYYY-MM` normalizado |

**Compara forma, nunca dado.** Comparar valores exigiria os mesmos uuid nos dois lados, o que
acorrentaria a suíte E2E ao banco do backend.

### O que NÃO é comparado, e por quê

Esta lista é a parte mais importante desta seção: é o que **não** está protegido.

- **Texto das mensagens.** Qualquer ajuste de tradução no backend reprovaria o harness sem o
  contrato ter mudado. Mas o front exibe a primeira mensagem de `details` no toast
  (`src/shared/api/parseApiError.ts`), então divergência de texto passa por aqui e aparece na tela.
- **Valores, e portanto tipos.** `meta.total_amount` é string no stub e número na API, e nada acusa.
- **O conteúdo de uma chave aninhada.** A chave é comparada; o que está dentro dela não. Vale para
  `data.user` no registro do portal e para `meta.links` na paginação. Item de lista também não: uma coleção vira o marcador `(lista)`, porque a conta criada
  no setup costuma ter lista vazia na API enquanto o stub tem dados.
- **Rota com throttle por chave fixa.** `POST /onboarding/resend` é `Limit::perHour(3)->by(email)`, e
  um caso manda sempre o mesmo corpo: a terceira execução na mesma hora receberia 429 em vez de 422.
  Houve um caso assim, ele foi pego pelo `expectedStatus` e removido de propósito. Quem readicionar
  vai colher vermelho intermitente — vale a mesma cautela para `/auth/login` e `/auth/forgot-password`.
- **Papéis que não têm conta.** O `TestUsersSeeder` semeia owner, admin e profissional; o titular
  nasce pelo registro do portal. **`receptionist` não é autenticável** — nasceria por convite, que
  exige token real. Nenhuma regra que dependa desse papel é arbitrada.
- **Sucesso que exige mutar a API.** Abrir convite de onboarding e executar uma solicitação LGPD: o
  setup não vai até lá, então esses 2xx não têm caso. Os cinco cadastros (`POST /clients`, `/users`,
  `/rooms`, `/equipment` e `/procedures`) saíram desta lista: o setup provisiona nome, CPF e e-mail
  inéditos por execução, e o sucesso deles é comparado.
- **Transição de estado do agendamento.** As regras de quem pode `cancel`, `check-in` e `confirm` no
  stub vieram da **leitura** do `AppointmentStatus` no backend, não de comparação automatizada — o
  harness só arbitra `no-show` em atendimento em andamento e antes do horário de início. Quem cobre
  essas transições de verdade é o Pest do backend (`AppointmentSchedulingTest`). O relatório de
  cobertura sinaliza essas rotas como "sem nenhum caso de sucesso".

### O relatório de cobertura

Toda execução imprime a cobertura, e ela distingue três coisas que é fácil confundir:

- **rotas sem nenhum caso de sucesso** — só caminhos de erro são arbitrados ali;
- **rotas com caso de sucesso cujo corpo não é comparado** — lista, corpo vazio ou não-JSON;
- **rotas que o stub serve e o contrato não exercita** — vindas do inventário que o próprio stub
  expõe em `GET /__e2e/routes`.

A terceira existe porque o relatório, na primeira versão, só enxergava rota que já tinha caso: rota
com zero casos sumia, e o número parecia melhor do que era. Foi atrás desse ponto cego que se
escondeu o `POST /auth/login` devolvendo duas chaves onde a API devolve cinco — na rota que todo
spec de E2E exercita.

### Como rodar local

Precisa dos dois lados de pé:

```bash
# 0. A imagem é privada: sem login o pull sai com `denied`
echo "$GITHUB_TOKEN" | docker login ghcr.io -u <seu-usuario> --password-stdin

# 1. A API real, pela imagem que o luxclin-backend publica
docker rm -f contract-api contract-pg 2>/dev/null
docker run -d --name contract-pg -e POSTGRES_DB=luxclin -e POSTGRES_USER=sail \
  -e POSTGRES_PASSWORD=secret -p 5432:5432 postgres:17
docker run -d --name contract-api --network host -e APP_ENV=ci -e DB_HOST=127.0.0.1 \
  ghcr.io/gabrielkaring/luxclin-api-ci:develop

# 2. O stub
npm run test:e2e:stub &

# 3. A comparação
npm run test:contract
```

Espere o container ficar `healthy` antes do passo 3: o healthcheck cobre migrations, chaves do
Passport e seeders. Derrube o stub antes de rodar o Playwright em modo produção, senão ele falha com
"port already used" — em modo dev o `reuseExistingServer` o reaproveita em silêncio, com as fixtures
da execução anterior.

### Na CI

O job `Contrato stub x API` do `ci.yml` faz o mesmo: sobe Postgres como service, puxa a imagem da
tag `develop`, espera o healthcheck (que cobre migrations, chaves do Passport e seeders), sobe o
stub e roda a comparação. Quando falha, despeja as últimas cem linhas do log da API.

A imagem é privada e vem do `luxclin-backend`: o package precisa estar liberado para este
repositório em *Package settings → Manage Actions access*, com papel Read.

**O check não bloqueia merge sozinho.** Como registrado em `00-diagramas.md`, job novo não gateia
por existir: enquanto `Contrato stub x API` não for marcado como required status check na proteção
da `develop`, ele roda, reporta e deixa passar. Verificação decorativa é pior que nenhuma, porque
dá confiança sem sustentá-la.

### Quando o harness reprova

**A divergência se corrige no stub, aproximando-o da API — nunca o contrário.** O harness não é um
teste do backend; é o que impede o dublê de mentir.

Duas regras que vieram de erro real:

1. **`expectedStatus` é obrigatório em cada caso.** Sem ele, um caminho digitado errado devolve 404
   nos dois lados, os dois concordam, e a família é declarada conferida sem ter sido exercitada.
2. **Um caso que continua verde com a regra quebrada não é um teste.** Antes de dar uma regra por
   coberta, neutralize-a e confirme que o harness reprova. Foi assim que se descobriu que a senha
   `"abc"` não provava o limite de oito caracteres: ela falhava por outras três regras ao mesmo
   tempo, e só um payload que cumpre todas as demais (`Ab1#x`) prova aquela.

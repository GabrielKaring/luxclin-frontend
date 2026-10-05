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

Os helpers abaixo definem o formato da resposta, e a escolha entre eles importa — o front quebra se
errar:

| Helper | Corpo | Quando |
|---|---|---|
| `ok(res, data)` | `{ data }` | Maioria dos endpoints |
| `paginated(res, items)` | `{ data, meta }` | Listagens com paginação |
| `raw(res, body)` | corpo cru | Endpoints que devolvem array direto |
| `fail(res, status, code, message, details)` | `{ error, code, message }`, mais `details` **só quando não vazio** | Erros padronizados do backend |
| `created(base, body)` | `base`, com **só** as chaves que já existem nela sobrescritas pelo corpo | Toda escrita (`POST`/`PUT`) — nunca ecoe chave que o cliente inventou |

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

As permissões do `/me` são as padrão do papel (`ROLE_PERMISSIONS`, alinhado aos defaults do
backend). Para testar uma matriz customizada, o teste passa a lista no token:

```ts
seedAuth(context, { role: "admin", permissions: ["users.view"] });   // e2e.admin^users.view
```

O `/me` devolve exatamente essa lista, e as rotas do stub que decidem por permissão leem a mesma
lista. Salvar um papel na matriz (`PUT /settings/permissions/{role}`) muda o `/me` só da sessão que
salvou, identificada pelo token inteiro. Quem salva com sucesso usa `session` para ter um token
exclusivo e não contaminar outro teste que roda em paralelo com o mesmo papel:

```ts
seedAuth(context, { role: "admin", session: randomUUID() });   // e2e.admin*<uuid>
```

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

Cinco jobs; `quality` e `e2e-gate` bloqueiam o merge:

| Job | O que faz |
|---|---|
| `quality` | `npm run lint` + `npm run typecheck`, depois **dois** `next build`: o de produção, que falha cedo, e o que aponta para o stub e vira artefato dos shards. Os três eram jobs separados até 14/09/2026 e repetiam `npm ci` três vezes |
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
dia e a asserção volta a ser tautologia — o oposto do que a regra protege. São as specs em que o fuso divergente
é a hipótese sob teste, e não um detalhe de ambiente — hoje quatro, todas achaveis por
`grep -l timezoneId tests/e2e`. Spec de outra feature que só precise de data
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
procedimento, onze agendamentos, quatro prontuários, nove recursos descartáveis para os casos de
atualização e remoção, e um titular do portal registrado pela rota pública — que é o que dá ao
harness uma sessão de papel `client`.

As fixtures não são intercambiáveis, e o critério é a **mutação que outro caso enxerga**, não a
mutação em si. O caso de sucesso muta do lado da API e não muta no stub, então uma escrita que algum
caso de erro observe deixaria o veredito dependendo da ordem de execução.

Boa parte das fixtures de escrita é usada uma vez **porque precisa**: reapresentá-la mudaria a
resposta da API e não a do stub. É o caso de quem troca estado de agendamento ou de prontuário, e
igualmente de quem precisa ser inédita por execução — CPF, e-mail, horário livre —, pela mesma razão:
a API lembra e o stub não, então um CPF repetido seria 422 lá e 201 aqui.

**Não tente decidir isso pela contagem de ocorrências.** Ela engana nos dois sentidos, e há exemplo
de cada um: `clientEmail` aparece uma vez e **não** é desse grupo, porque o caso dela é um 422 que
depende do e-mail já existir; `recordToUpdate` também aparece uma vez, mas por escolha e não por
necessidade — o `PUT` só troca `notes`, não o `status`, então um segundo uso voltaria 200 igual. A
pergunta certa é sempre a mesma: **algum outro caso observa o que esta escrita muda?**

A mais traiçoeira é o **`refreshToken`**, e por isso vai nomeada: reusá-la falha de forma
intermitente. Dentro da janela de graça do backend (`auth.refresh_grace_seconds`, 10s) o segundo uso
recebe o par já emitido e fica verde; fora dela a cadeia é invalidada e vem `REFRESH_TOKEN_REUSED`
(401) contra 200 do stub. Não há aviso nenhum no `cases.ts`; esta linha é o único lugar que conta.

O caso que exige pensar é o contrário. `finalizedRecord` e `draftRecord` **também** recebem escrita
de sucesso (um adendo e uma foto) e mesmo assim reaparecem em vários casos de erro, porque **nenhum
caso conta adendos nem fotos**: o que cada um observa é o `status` do prontuário, a validação do
corpo, ou o par atendimento↔prontuário — e nenhuma das duas escritas mexe nisso.

Quem for acrescentar caso precisa fazer essa conta, não olhar a contagem de ocorrências.

Há **uma** escrita no harness sem recurso descartável possível: o `PUT /clinic/settings`, que é
singleton. Ela só é segura porque o corpo repete a grade que o backend semeia no nascimento da
clínica — **os sete dias abertos das 08:00 às 18:00**, vindos do `seedForClinic`. Não copie a grade
do stub para esse corpo: o stub fecha o domingo e encerra o sábado ao meio-dia, e enviar isso
**encolheria** a grade da API — fechando um dia inteiro e cortando a tarde de outro.

O estrago é de transição e por isso engana. O `slotFactory` lê a grade no setup, antes dos casos, e a
escrita persiste no banco: **a execução que encolhe a grade reprova, e as seguintes passam**, porque
já leem a grade encolhida. Não é flake recorrente, é uma falha única — e num banco recriado a cada
run, como o da CI, ela volta a acontecer sempre. Some-se que encurtar o sábado invalida horários
dentro de um dia que continua aberto, e que a mudança marca agendamentos reais em
`flagged_for_review`, sujando o banco além de reprovar.

Contra isso o setup tem uma guarda: ele compara a grade lida com a `SEEDED_BUSINESS_HOURS` e aborta
com mensagem explícita se diferirem, em vez de deixar o `PUT` reescrever em silêncio. As duas pontas
saem da mesma constante.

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
| BOM UTF-8 nos primeiros bytes | medido em qualquer resposta; na prática pega o CSV do relatório financeiro, que o Excel precisa para abrir acentuado |

**Compara forma, nunca dado.** Comparar valores exigiria os mesmos uuid nos dois lados, o que
acorrentaria a suíte E2E ao banco do backend.

### O que NÃO é comparado, e por quê

Esta lista é a parte mais importante desta seção: é o que **não** está protegido.

- **Texto das mensagens.** Qualquer ajuste de tradução no backend reprovaria o harness sem o
  contrato ter mudado. Mas o front exibe a primeira mensagem de `details` no toast
  (`src/shared/api/parseApiError.ts`), então divergência de texto passa por aqui e aparece na tela.
- **Valores, e portanto tipos.** `meta.total_amount` é string no stub e número na API, e nada acusa.
  O caso concreto que mais engana é o `flagged_for_review` da configuração da clínica: só a chave é
  comparada, então uma execução em que a API marque agendamentos para revisão e o stub reporte
  zero passa verde.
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
- **Sucesso que exige mutar a API.** O setup provisiona por execução nomes, CPFs e e-mails inéditos,
  onze agendamentos, quatro prontuários e nove recursos descartáveis, então **têm** 2xx comparado os
  cadastros nos três verbos (`POST`, `PUT` e `DELETE` de `clients`, `users`, `rooms`, `equipment` e
  `procedures` — o backend não expõe `DELETE /users/:id`), o `PUT /clinic/settings`, a agenda (criar,
  remarcar, `confirm`, `check-in` e `cancel`) e o prontuário inteiro (abrir, atualizar, finalizar,
  adendo e foto). O
  relatório chama de **"rotas sem nenhum caso de sucesso"** as que têm caso mas nenhum 2xx, e são
  treze; fora delas há ainda as que não têm caso algum. Os dois números são impressos a cada execução — **leia o
  relatório de cobertura, não esta lista**, que envelhece. Dessas treze, **dez mutam**: `no-show`
  (tratado abaixo), `PATCH /portal/appointments/:id/cancel`, `POST /portal/appointments`,
  `POST /auth/set-password`, `POST /commissions/close`, os três passos de onboarding
  (`session`, `clinic` e `password`) e as duas execuções LGPD (`anonymize` e `export`). O caso do
  `POST /onboarding/password` é o mais instrutivo: um sucesso ali trocaria a senha do owner semeado e
  derrubaria o login das execuções seguintes. As outras três são leituras
  (`GET /portal/availability`, `GET /portal/procedures` e `GET /privacy/requests/clients/:id`): não
  têm 2xx por falta de caso escrito, não por impedimento — cabem em quem for estender o harness.
- **Autenticação, em boa parte do stub.** O dispatcher não tem porta de autenticação global: só
  passa por `authenticated()` ou `guard()` a rota que pede explicitamente, e **nenhuma** rota
  dinâmica de cadastro pede — `clients/:id`, `users/:id`, `rooms/:id`, `equipment/:id` e
  `procedures/:id`, em todos os métodos que cada uma serve. Também não pedem três rotas de leitura de
  cliente (`clients/:id/appointments`, `/timeline` e `/compare`) e nove rotas estáticas. Ser dinâmica
  não é a propriedade: `GET /procedures/:id/professionals` e `GET /procedures/:id/rooms` são dinâmicas
  e **pedem** `guard()`. A varredura das 75 rotas do inventário, em 06/09/2026, achou **22** respondendo sem token onde a
  API responde 401 — 10 + 3 + 9. Não vale a pena listar as 22 aqui: a lista envelhece e já induziu
  erro; para o número de hoje, compare os dois lados sem `Authorization` sobre `GET /__e2e/routes`.
  O harness não acusa nenhuma delas, e o motivo é outro: **todo caso manda token**. Onze das 22 até
  têm caso — os `PUT` e `DELETE` de cadastro, o `PUT` e o `GET` de `/clinic/settings` —, mas nenhum
  deles dispara sem `Authorization`, que é a única forma de a divergência aparecer. Um spec de E2E que dependesse
  dessa checagem passaria aqui e falharia contra a API.
- **Erro misto de presença e de formato.** O `requireFields` do stub reúne **todas** as ausências e
  curto-circuita ali, sem nunca chegar à validação de formato, então as chaves de `details` divergem quando o payload tem os
  dois problemas ao mesmo tempo: `{"password":"abc"}` no `set-password` devolve
  `["email","password","token"]` na API e `["email","token"]` no stub — o
  comparador ordena as chaves antes de juntar, então o que diverge é o conjunto, não a ordem do fio. Nenhum dos casos de senha
  combina campo ausente com campo inválido, e é só por isso que o harness fica verde.
- **`starts_at` no corpo da criação e da remarcação.** `freeSlot` e `rescheduleSlot` são data fixa no
  stub (constante literal em `STUB_FIXTURES`) e data relativa na API, calculada pelo `slotFactory` a
  partir da grade de funcionamento. **Não é por falta de grade no stub** — ele tem `CLINIC_BUSINESS_HOURS`
  e serve em `GET /clinic/settings`, na mesma forma que o `slotFactory` consome; é que ninguém a
  consultou ao escrever as constantes. Como cada lado manda uma data diferente, o harness **nunca**
  vai arbitrar a antecedência mínima nem a janela de funcionamento. Hoje não produz falso verde
  porque o `POST` e o `PUT` do stub só fazem `requireFields` sobre esse campo; no dia em que o stub
  ganhar essa validação, as duas constantes precisam virar relativas antes — a grade para isso já
  está lá.
- **Sucesso do `no-show`.** Das quatro transições de `/appointments`, é a única sem caso de sucesso,
  e por impossibilidade, não por esquecimento: `markNoShow` exige `assertStarted`, ou seja um
  agendamento cujo horário já passou, e o `slotFactory` do setup só agenda de 2 a 8 dias no futuro.
  Produzir esse estado contra a API real exigiria congelar o relógio do container ou afrouxar a
  regra — nenhum dos dois cabe num harness de contrato. Quem cobre o sucesso do `no-show` de verdade
  é o Pest do backend (`AppointmentSchedulingTest`). As outras três **são** arbitradas aqui, no
  sucesso e na recusa por estado inválido. Fora de `/appointments`, o cancelamento pelo portal
  (`PATCH /portal/appointments/:id/cancel`) também é transição e também não tem sucesso comparado.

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
  -e CLINICAL_DISK=local \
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

O `CLINICAL_DISK=local` não é detalhe de conveniência. O disco `clinical` do backend é driver `s3`
(Cloudflare R2), mas `league/flysystem-aws-s3-v3` não está declarado no `composer.json` de lá: sem a
variável, o upload de foto responde **500** com `Class "…\PortableVisibilityConverter" not found`.
Foi este harness que descobriu isso, ao ser a primeira coisa do projeto a exercitar o disco de
verdade — a suíte do backend nunca pegou porque todo teste de foto faz `Storage::fake`. O defeito é
do backend e vale para produção — a `docs/deploy.md` de lá inclusive prescreve `CLINICAL_DISK=clinical`
para produção, que é exatamente a configuração que quebra. Enquanto não for corrigido no backend
(declarar o pacote, e dar à imagem de CI um default próprio, como ela já faz com `QUEUE_CONNECTION`),
a variável mantém a rota exercitável aqui, e o `ClinicalPhotoUrl` já prevê disco local devolvendo as
mesmas chaves.

### Na CI

O job `Contrato stub x API` do `ci.yml` faz o mesmo: sobe Postgres como service, puxa a imagem da
tag `develop`, espera o healthcheck (que cobre migrations, chaves do Passport e seeders), sobe o
stub e roda a comparação. Quando falha, despeja as últimas cem linhas do log da API.

A imagem é privada e vem do `luxclin-backend`: o package precisa estar liberado para este
repositório em *Package settings → Manage Actions access*, com papel Read.

**O check não bloqueia merge, e isso é decisão, não pendência.** Job novo não gateia por existir, e
o `Contrato stub x API` **não** foi acrescentado aos required status checks da `develop` — decisão do
Gabriel em 06/09/2026, o CA 11 da LUX-205, que fica registrado como não atendido por escolha. Os
obrigatórios seguem sendo dois, hoje `Lint, Typecheck e Build` e `E2E (Playwright)`. A razão que ele deu foi
não querer mais um check capaz de segurar merge num repositório onde a suíte E2E dá trabalho; vale
notar que a flakiness mais citada, a do `financial-export`, é artefato do `next dev` e não aparece no
build de produção, que é o modo da CI. O job roda, reporta e deixa passar; quem abre PR precisa
**ler** o resultado, porque nada o obriga a olhar.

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

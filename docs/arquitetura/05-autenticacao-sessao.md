# 5. Autenticação e sessão

## O problema

Depois que o backend emite `access_token` (1h) e `refresh_token` (7 dias), o frontend precisa
resolver três coisas: **onde guardar** os tokens sem expô-los a XSS, **como renovar** o access
token expirado sem incomodar o usuário e **como impedir** acesso a rotas privadas sem sessão.

## Onde os tokens vivem: cookies httpOnly

`src/shared/lib/session.ts` define os cookies e suas opções:

```ts
export const COOKIE_NAMES = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
  SESSION_RETRY: "session_retry",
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
concentra a lógica de sessão de borda.

O middleware roda no runtime **Node** (`runtime: "nodejs"` no `config` de `src/middleware.ts`),
decisão de 16/11/2026. A renovação de sessão repassa o IP do cliente ao backend, e quem resolve o
IP é `trustedClientIp` (`src/shared/lib/client-ip.ts`), que usa `BlockList` e `isIP` de
`node:net`. No runtime edge esse módulo não existe e o `next build` falha
(`UnhandledSchemeError: Reading from "node:net"`). Com o middleware em Node, nada mais roda em edge,
e o `src/instrumentation.ts` só inicializa o Sentry no runtime Node.

- **Listas explícitas de rotas** em `src/shared/lib/routes.ts`: `AUTH_ROUTES` (`/login`,
  `/register`, `/set-password`) e `PRIVATE_ROUTE_PREFIXES` (`/dashboard`, `/appointments`,
  `/patients`, ..., `/billing`). Rota privada nova precisa entrar na lista — proteção é opt-in
  declarado, não adivinhação. As listas moram fora do `proxy.ts` porque o route handler de sessão
  expirada também as consulta, para validar o destino do redirect.
- **`/onboarding` fica fora das duas listas**, e é a única rota assim. Quem chega pelo link do
  convite ainda não tem sessão, e quem retoma o cadastro no meio já tem — como rota de auth, o
  dono autenticado seria devolvido ao dashboard, que o manda de volta para o onboarding. A
  consequência é que o middleware não renova token nessa rota, então a **própria página** trata a
  sessão expirada: `/me` respondendo 401 com refresh token no cookie manda para
  `/api/auth/session-expired`, o mesmo route handler que atende as rotas privadas. É por isso que
  `safeNext` aceita `/onboarding` como destino de volta, além dos prefixos privados.
- **`x-pathname` no request que segue** (`forward()`): layout server component não recebe a rota
  sendo renderizada, e o gate de sessão precisa dela para devolver o usuário ao lugar certo depois
  de renovar. O `set` sobrescreve qualquer valor que o cliente tenha mandado. Página com ponto
  no caminho (`/patients/maria.silva`) passa pelo matcher e pela sessão como as outras; só o
  arquivo com extensão estática conhecida fica de fora. Nos caminhos que ficam de fora o header do cliente passa,
  e quem segura a linha é a validação do destino: o pior caso é o atacante redirecionar a si mesmo
  para outra rota privada.
- **Sem sessão em rota privada** → redirect para `/login`, limpando cookies órfãos.
- **Access token ausente mas refresh token presente** em rota privada → o middleware tenta
  renovar direto no backend (`POST /api/v1/auth/refresh`); sucesso grava os novos cookies e
  redireciona para a própria URL (a navegação continua como se nada tivesse acontecido).
- **Falha na renovação** → o desfecho depende de quem falhou. Refresh **recusado** pelo backend é
  sessão morta: redirect para `/login` limpando os cookies. Backend **indisponível** (5xx, timeout,
  conexão recusada, os transitórios `408` e `429`, e resposta `2xx` ilegível ou sem tokens utilizáveis)
  redireciona para `/session-unavailable`, **preservando o refresh token** — o login mostraria um
  formulário de senha a quem tem sessão viva, e a senha também falharia, porque quem está fora é o
  servidor. A tela nova diz isso e oferece nova tentativa para a rota originalmente pedida, mais
  **Sair** para quem realmente quer trocar de sessão — sem essa saída, quem quisesse sair de vez
  ficaria preso numa tela que insiste em recuperar a sessão que ele quer abandonar.
- **Autenticado tentando acessar `/login`** → redirect para `/dashboard` (não faz sentido logar
  duas vezes).
- Assets e `/api/*` são ignorados (`shouldSkipMiddleware` + o `matcher` do `middleware.ts`). Asset
  é reconhecido pela extensão (ico, png, jpe?g, gif, webp, avif, svg, woff2?, ttf, otf, txt, xml,
  webmanifest, map), sem diferenciar maiúsculas (`/apple-icon.PNG` também é asset), e não por
  qualquer ponto no caminho. A lista aparece duas vezes, de propósito: o
  `matcher` precisa ser literal, porque o Next lê o `config` sem executar o módulo, e por isso
  escreve cada letra como classe (`[pP][nN][gG]`) no lugar da flag `i` de `STATIC_FILE_EXTENSION`. A
  proteção das rotas de API é dos próprios handlers/backend, e rodar middleware em asset é custo
  sem benefício. Ignorados pela sessão, não pela CSP: o path de `shouldSkipMiddleware` que o
  `matcher` deixa passar segue sem leitura de cookie, mas ainda recebe a CSP e o nonce
  ([documento 10](10-imagem-e-deploy.md#csp-com-nonce-no-middleware)).

## Renovação em três lugares, de propósito

O refresh acontece em **três camadas complementares**:

| Camada | Quando atua | Arquivo |
|--------|-------------|---------|
| Middleware | Cookie de access **ausente** e refresh presente, em rota privada | `src/shared/lib/proxy.ts` |
| Gate de sessão | Cookie de access **presente mas recusado** pelo `/me` no render do servidor | `src/shared/lib/require-session.ts` + `src/app/api/auth/session-expired/route.ts` |
| Cliente `api()` | Chamadas de dados já dentro da SPA que recebem 401 | `src/shared/api/client.ts` |

A camada do meio existe porque o middleware não valida o token, só a presença dele: token expirado
ou revogado passava e a área logada renderizava sem usuário. Quem detecta é o `/me` no render, e
quem age é um route handler — **layout server component não pode gravar cookie**.

Os redirects do `/api/auth/session-expired` saem com `Location` relativo (`/dashboard`, `/login`,
`/session-unavailable?next=...`), montados com `new NextResponse(null, { status: 307 })` e não com
`NextResponse.redirect`, que exige URL absoluta. No build standalone, o `request.url` de um route
handler carrega a origem interna do container (`HOSTNAME=0.0.0.0`, `PORT=3000` e o protocolo do
`X-Forwarded-Proto`), e o Next devolve o `Location` de route handler como foi escrito: resolver o
destino contra `request.url` mandava o navegador para `https://0.0.0.0:3000/dashboard`. O
middleware pode continuar usando `new URL(destino, request.url)` porque o Next relativiza o
`Location` dos redirects dele antes de responder. O relativo também dispensa ler `Host`,
`X-Forwarded-Host` ou variável de ambiente para descobrir a origem pública: o navegador resolve
contra a URL que ele mesmo pediu.

O gate é chamado no layout privado **e em cada página** que decide algo por papel ou permissão. A
repetição não é descuido: o Next não re-renderiza o layout compartilhado ao trocar só de segmento,
então navegação por link não passa pelo layout. Página privada nova que decida por papel ou
permissão precisa chamar
`requireSession()`.

O `/me` também traz `permissions`, a matriz que a clínica configurou para o papel do usuário, e
`getCurrentUserResult()` a entrega em `user.permissions`. Para perguntar por uma permissão existem
`can(permissions, chave)` e `canAny(permissions, chaves)`, funções puras em `src/shared/lib/can.ts`
que servem ao servidor e ao cliente, e `useCan(chave)` e `useCanAny(chaves)` para client component,
lidos do `PermissionsProvider` que o layout privado monta com as permissões do `/me`
(`src/shared/providers/permissions-provider.tsx`). O menu lateral decide cada item por permissão:
cada entrada de `nav-config.ts` declara as permissões que a liberam, e qualquer uma basta. Painel,
agenda, financeiro, recomendações, profissionais, procedimentos, salas, pacientes e prontuário seguem
a mesma regra, sem flag de papel recebida por prop. No painel, em recomendações, em profissionais, em
procedimentos (`settings.manage-services`), em salas e equipamentos (`resources.manage`, que vale
também para `/equipment`, um redirecionamento para `/rooms`), em pacientes e no prontuário, a página
server escolhe a tela com `can()` ou `canAny()` (o painel da clínica com `dashboard.view` vence o
do profissional, que pede `appointments.view-own`); agenda e financeiro decidem dentro do client
component. Em todas, as ações de criar dentro do client component perguntam ao `useCan` ou ao
`useCanAny`. Em salas, equipamentos e procedimentos, editar, excluir e os interruptores de ativo não
perguntam: só ficam alcançáveis com a permissão da rota, porque a página e a API barram antes. Na
agenda, criar, editar e fazer check-in são permissões separadas (`appointments.create`,
`appointments.edit`, `appointments.check-in`), como nas rotas. Com `medical-records.view`, a gaveta
do agendamento leva à tela de atendimento: o check-in navega para ela, e o rodapé tem o link
"Abrir atendimento", "Continuar atendimento" ou "Ver registro", conforme o status; "Abrir
atendimento" só aparece no agendamento de hoje, no fuso da clínica. Sem a permissão, o check-in
fecha a gaveta e o link não aparece. O item Agenda do menu aparece com `appointments.view-all` ou
`appointments.view-own`. Quem tem só a segunda abre a agenda no modo "minha agenda": a API devolve
só os agendamentos dela, o dia mostra uma coluna só, com o nome que vem do `/me`, e a tela não pede
a lista de profissionais nem mostra o filtro de profissional, o "Novo agendamento" e o "Reagendar
paciente" da gaveta, mesmo que um papel personalizado tenha `professionals.view` ou
`appointments.create`. Um link `?appointment=` fora do período carregado busca o agendamento pelo
id; no 404, a tela avisa que ele pode não existir ou ser de outra profissional. A lista e a ficha
de pacientes abrem com `canAny()` sobre `patients.view` e `medical-records.view`; quem tem só a
segunda, sem `medical-records.full-access`, recebe da API a lista recortada aos pacientes que já
atendeu, e a tela diz isso no subtítulo e no estado vazio. Na ficha, editar pede `patients.edit`,
inativar pede `patients.delete` (a ação é um `DELETE`), abrir o prontuário pede
`medical-records.view` e ver as recomendações pede `analytics.view`. Na aba de agendamentos da
ficha, com `medical-records.view`, as linhas em andamento e concluídas levam à tela de atendimento;
as outras ficam sem link. No prontuário, cada ação segue a permissão de escrita da rota
(`medical-records.create` para criar, `medical-records.update` para alterar e remover,
`patients.edit` também nos alertas). Finalizar pede as duas, `medical-records.update` e
`medical-records.create`, porque a tela grava o prontuário com um `PUT` antes do `/finalize`. Sem
`medical-records.create`, os adendos existentes continuam visíveis e só o formulário de adendo novo
some. A aba LGPD pede `privacy.manage`. O preço do atendimento segue a regra do backend, num hook
só, `useCanViewPrices()` (`src/shared/hooks/useCanViewPrices.ts`): `financial.view-reports` ou
`appointments.view-all`, qualquer uma basta. Ele decide a aba Financeiro do prontuário, a coluna de
valor da aba de agendamentos do paciente e o "Investimento total" do cabeçalho da ficha e do
prontuário; sem a permissão, a aba some, a coluna some e o cabeçalho fica com três números. Para
quem vê, preço ou investimento que a API devolve como `null` não vira "R$ 0,00": na aba e na
coluna aparece `—`, e o "Investimento total" some. O `patients.view-own-portal`, que o backend
também aceita, fica de fora de propósito: só o papel do portal o tem, e o layout privado manda
esse papel para `/portal` antes de qualquer destas telas. Em Configurações, a página escolhe as seções com `can()`:
Clínica aparece com `settings.view-clinic` e só edita com `settings.manage-clinic` (sem ela, os
campos ficam desabilitados e os botões de salvar e de trocar o modelo de remuneração somem); Equipe
aparece com `users.view`, e convidar, editar e ativar ou desativar pedem `users.manage`; Permissões,
a matriz da clínica, aparece com `settings.manage-team`. A matriz mostra módulos, permissões e papéis
na ordem e com os rótulos que a API devolve, e o papel com `editable: false` (o proprietário) não tem
botão de salvar. Chave que o cliente não conhece conta como ausente, e `/me` sem o campo vale como
lista vazia. Uma permissão alterada na matriz só aparece na tela quando o `/me` é lido de novo: depois
de salvar um papel, a tela chama `router.refresh()`, que renderiza de novo o layout e a página com um
`/me` novo, então quem alterou o próprio papel vê o menu e as seções mudarem na hora; os outros usuários do papel, quando o `/me`
deles for lido de novo. O papel ainda decide quatro coisas: a área (equipe ou portal), o rótulo do
usuário, a atribuição de papel na gestão de usuários e, ali mesmo, a proteção do proprietário (só o
proprietário altera outro proprietário, como no `UserPolicy`, e usuário fora dos papéis de equipe não
é editado por essa tela). Todo o resto decide por permissão.

O layout privado usa a mesma leitura para uma segunda decisão: clínica com **onboarding pendente**
não abre a área logada, o dono é levado para `/onboarding`. O passo e a marca de conclusão chegam no
bloco `clinic` do `/me`, então o desvio não custa requisição nenhuma — a leitura já acontecia ali e é
memoizada por request. A alternativa avaliada foi decidir na borda, com o passo num cookie lido pelo
middleware; ficou de fora porque criaria uma segunda fonte de verdade com validade própria sem
economizar chamada.

O mesmo bloco `clinic` traz o estado da assinatura, e o `CurrentUser` o entrega em três campos,
cada um `null` quando o `/me` não manda o bloco (o paciente não recebe `plan` nem `billing`):

| Campo | Origem no `/me` | O que traz |
|-------|-----------------|------------|
| `access` | `clinic.access` | `status` (`trial`, `trial_expired`, `active`, `past_due`, `suspended`, `canceled` ou `blocked`) e as datas da régua: `trialEndsAt`, `deletionAt`, `currentPeriodEnd`, `graceEndsAt`, `blockedAt` |
| `plan` | `clinic.plan` | `code`, `interval` (nulo em teste, sem assinatura e na concessão manual sem ciclo), `source`, `modules` (só os módulos pagos), `founder`, `scheduledChange` e `recommended` |
| `billing` | `clinic.billing` | `canManage` e `contactName` |

O mapeamento fica em `src/shared/lib/billing/normalize.ts` e tolera o que o backend ainda não
manda: campo ausente vira `null`, valor fora da lista conhecida vira `null` (ou some, dentro de
`modules`) e `modules` ausente vira lista vazia. Os dois booleanos são a exceção: `founder` e
`canManage` nunca são `null` e só são verdadeiros com `true` explícito, então ausente vira `false`.
Quem decide mostrar checkout é o `billing.canManage`, não a lista de `permissions`. Em `/billing`,
`/billing/plans` e `/billing/return`, quem não gerencia vê só o aviso para falar com `contactName`
(ou com o responsável pela clínica, quando o nome vem nulo): "para gerenciar a assinatura" em
`/billing`, "para assinar" nas outras duas. Em Configurações, a seção "Assinatura" (resumo do plano
e do estado, com o link para `/billing`) só existe para quem tem `canManage`.

### Os quatro estados de sessão

`getCurrentUserResult()` classifica a resposta do `/me`, e cada estado tem um desfecho próprio:

| Estado | Origem | Desfecho |
|--------|--------|----------|
| `ok` | 200 | renderiza normalmente |
| `unidentified` | 401 | sai pelo gate: renova e volta à rota, é expulso, ou vai ao aviso de acesso não renovado quando o servidor está fora |
| `forbidden` | 403 | tela de acesso não confirmado, **sessão preservada** — renovar token não resolve permissão |
| `unavailable` | 5xx, rede, corpo ilegível | aviso de perfil indisponível com ação de recarregar, **sessão preservada** |

`requireSession()` devolve `Exclude<CurrentUserResult, { status: "unidentified" }>`: sessão morta sai
pelo redirect e **não chega** a quem chama, o que impede uma página de decidir errado sobre ela — foi
exatamente esse o bug de as telas dizerem "sem permissão" para quem só precisava renovar o acesso.

### O freio contra ciclo

O handler grava `session_retry` (15s) junto com os tokens renovados. Se o usuário voltar ao handler
com essa marca, ele não tenta renovar de novo: renovar não resolve o que o backend recusa de forma
persistente, e insistir rotacionaria a sessão em ciclo. Nesse caminho só o access token é apagado —
o refresh sobrevive, para não derrubar a sessão de outra aba que acabou de renovar.

### Destino do redirect

O handler recebe o destino em `?next=` e só aceita **rota privada conhecida**: sem o allowlist, um
valor forjado transformaria a renovação de sessão em redirect para fora do app. Requisição vinda de
outra origem (`Sec-Fetch-Site: cross-site`) não renova — termina no login, porque link externo para
rota privada é entrada legítima e o header não distingue os dois casos.

O filtro (`safeNext`) e a limpeza do destino (`requestedPath`, que descarta o `_rsc` do App Router)
vivem em `shared/lib/routes.ts`. O `requestedPath` é do middleware, que o aplica ao montar o header
`x-pathname` e o destino do aviso; o `safeNext` é de quem consome esse valor depois — o handler e a
própria tela de aviso. Compartilhar importa porque os dois caminhos precisam produzir o **mesmo**
destino para a mesma navegação: quando eles divergem, a pessoa volta de uma renovação num lugar
diferente de onde pediu.

`/session-unavailable` fica fora do allowlist privado e fora das rotas de auth de propósito: ela
precisa renderizar sem access token, e o middleware não pode nem gateá-la nem desviá-la ao dashboard.
O botão de nova tentativa é uma navegação de **documento**, não do router — é ela que reexecuta o
middleware e a renovação.

A rota interna `POST /api/auth/refresh-token` (`src/app/api/auth/refresh-token/route.ts`) faz a
ponte para o cliente: lê o refresh token do cookie (que o JS não pode ler), chama o backend e
regrava os cookies renovados. A resposta **não devolve os tokens** — eles só existem como cookie
httpOnly, e repeti-los no corpo os exporia ao JavaScript sem nenhum consumidor.

Os desfechos da rota distinguem de quem é a falha: `401` limpando os cookies quando a sessão morreu,
`503` com os cookies **intactos** quando o backend está indisponível, e `502` quando ele responde
`2xx` sem os tokens. O cliente `api()` só manda o usuário para `/login` no primeiro caso.

**Só refresh recusado pelo backend custa a sessão.** As três camadas concordam nisso: resposta `2xx`
sem os tokens é defeito do servidor, não sessão morta, e nem o middleware nem o gate apagam o refresh
token por causa dela. Cobrar login novo por bug do backend é tratar o sintoma errado.

## O fluxo completo

```
Login → backend emite tokens → gravados como cookies httpOnly
  │
  ├─ Navegação: middleware valida/renova antes de renderizar rota privada
  ├─ Dados: api() → proxy BFF injeta Bearer; 401 → refresh transparente → repete
  ├─ Refresh recusado (7 dias expirados / revogado) → cookies limpos → /login
  └─ Backend indisponível → refresh preservado → /session-unavailable → nova tentativa
```

O componente de feature não participa de nenhum passo — autenticação é infraestrutura
(documentos 1 e 2), não preocupação de domínio.

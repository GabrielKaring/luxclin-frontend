# Fuso horário da clínica

O produto exibe **o relógio da clínica**, não o do aparelho, tanto no portal do cliente quanto nas
telas de dentro da clínica. O motivo não é técnico: o compromisso é físico, e quem agenda precisa
estar na porta da clínica naquele horário. Exibir no fuso do dispositivo faria cliente e recepção
discordarem sobre o **dia** quando um dos dois estivesse fora do fuso — os dois lendo o mesmo
instante, só que em relógios diferentes.

O backend já partia dessa premissa: no repositório `luxclin-backend`, o `PortalAvailabilityRequest`
documenta o `date` como *"Dia consultado, no fuso da clínica"* e o `AppointmentSchedulingService` faz
`Carbon::parse($date, $clinic->timezone)`. Era o frontend que mandava o dia do aparelho.

## De onde vem o fuso

`GET /api/v1/me` devolve `clinic.timezone`. O `getCurrentUserResult`
(`src/shared/lib/get-current-user.ts`) o lê, e os dois layouts o entregam pelo
`ClinicTimezoneProvider` (`src/shared/providers/clinic-timezone-provider.tsx`): o do portal
(`src/app/(client)/layout.tsx`) e o das telas privadas (`src/app/(private)/layout.tsx`). Os
componentes leem por `useClinicTimezone()`.

O provider nasceu dentro do `client-portal` e foi promovido para `shared/providers/` quando a agenda
virou o segundo consumidor, e não antes — a mesma regra da promoção de hook
([documento 3](03-dados-estado.md#promoção-de-hook-para-sharedhooks)). Um contexto em vez de prop
threading porque os consumidores da agenda são folhas fundas — `ConflictSuggestions` e
`TimeSlotField` vivem dois níveis abaixo dos drawers, que já recebem tudo por prop.

Resolvido no **servidor** de propósito: buscá-lo por `useMe()` no cliente exibiria as datas no fuso
do dispositivo até a resposta chegar, e elas mudariam sob os olhos do usuário.

Fuso ausente ou que o ICU não conhece vira `undefined` no `safeTimeZone`, que é o valor que o
`Intl` interpreta como "use o dispositivo" (`null` faria o `Intl` lançar). A falha degrada para o
comportamento antigo em vez de derrubar a tela.

## Qual helper usar no portal

`src/features/client-portal/lib/format.ts` expõe dois níveis:

- **Crus** — `formatAppointmentTime`, `formatFullDate`. Formatam no fuso recebido e **não** rotulam.
  Use na grade de horários, onde o campo "Data" logo acima já dá o contexto, e na linha do tempo do
  histórico, onde repetir o rótulo em cada entrada pesaria mais do que a ambiguidade que ele desfaz.
  Essa segunda fronteira é de densidade visual, não de contexto: a aba "Anteriores" é a mesma
  consulta de compromisso passado e **é** rotulada, porque ali cada entrada é um cartão com data,
  duração, profissional e status, onde uma linha a mais se dilui — na timeline, o rótulo dobraria
  a linha de cada entrada.
- **Com rótulo** — `formatWhenAtClinic`, `formatFullDateAtClinic`. Use onde o compromisso é firmado
  ou consultado: confirmação do agendamento, card do próximo, lista de agendamentos, diálogo de
  cancelamento e os avisos de procedimento repetido.

O fuso é parâmetro **obrigatório** nos dois níveis. Esquecer vira erro de compilação, não data
errada em silêncio.

## O rótulo "(horário da clínica)"

Só aparece quando o dispositivo mostraria coisa diferente, e a comparação é sobre o **valor
renderizado**, nunca sobre o identificador do fuso: `America/Fortaleza` e `America/Sao_Paulo` são
nomes diferentes que hoje mostram a mesma hora, e rotular ali seria ruído sem ambiguidade. Cada
ponto compara exatamente a string que vai à tela — por isso o aviso de "último atendimento", que
não exibe hora, compara só a data.

**O rótulo é client-only.** O `withClinicHint` compara contra o fuso do processo, que no servidor é
o do runtime (UTC na maioria dos deploys), não o do dispositivo. Hoje isso não morde porque nenhum
desses pontos chega ao HTML do servidor — os dados vêm por TanStack Query e não há
`prefetchQuery`/`dehydrate` no portal. **Adicionar prefetch a essas telas passa a renderizar o
rótulo no servidor e produz mismatch de hidratação**, silencioso, em texto. Se um dia isso for
necessário, o rótulo tem de sair do render do servidor antes.

## O dia de calendário

O `todayAtClinic` deriva o `YYYY-MM-DD` no fuso da clínica e alimenta o valor inicial e o piso do
seletor de data. Ele passa o instante explicitamente ao `Intl` — sem isso, o `formatToParts` lê o
`Date.now` intrínseco e escapa de relógio mockado em Node.

A data escolhida que envelhece (aba aberta atravessando a meia-noite da clínica) é corrigida por
**derivação**, não por efeito: vale o piso quando a escolha ficou abaixo dele, e escolha de dia
futuro permanece intacta.

## A agenda de dentro da clínica

A agenda lê e **escreve** horário, o que traz um segundo problema: exibir no fuso certo não basta se
o formulário devolver o instante do fuso do aparelho. Os dois lados vivem em
`src/shared/lib/datetime.ts`:

- `hourAt(iso, timeZone)` dá a hora do relógio de parede da clínica, e é o que põe o atendimento na
  linha certa da grade do `AgendaGrid`. Antes era `new Date(iso).getHours()`, a hora do aparelho.
- `instantAt(date, time, timeZone)` é o inverso do par `calendarDate` + `formatTime`: o dia e a hora
  que a tela mostra viram o instante ISO que o backend recebe. É o que os drawers de criar e de
  editar usam no `starts_at`, no lugar de `new Date("YYYY-MM-DDTHH:mm:00")`, que lia o texto como
  relógio do aparelho.

Os dois derivam o deslocamento do fuso **no instante em questão**, não no de agora, e o `instantAt`
aplica a correção duas vezes: o primeiro deslocamento é lido num instante que ainda é chute, e
horário de verão o move. Sem a segunda passada, o dia da virada erra em uma hora.

**Aqui não há rótulo "(horário da clínica)".** Quem opera a tela está na clínica: o rótulo em cada
horário da grade seria ruído numa tela que é toda, e só, o relógio da clínica. O rótulo existe no
portal porque lá o cliente pode estar em outro fuso e não tem como saber qual dos dois está lendo.

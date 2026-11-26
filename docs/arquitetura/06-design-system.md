# 6. Design System Luxclin

## O problema

Sem um sistema de design, cada tela resolve cor, espaçamento e componente do seu jeito — o
produto vira uma colagem e cada ajuste visual exige caçar valores hardcoded pelo código. O
Design System centraliza essas decisões em dois níveis: **tokens** (os valores) e **primitivas**
(os componentes que os aplicam).

## Tokens — `src/app/globals.css` (Tailwind v4 `@theme`)

A direção é "boutique contida": canvas quente, cards sem borda com sombra tingida de ink, ação
principal em ink e o rosé reservado ao destaque. As escalas de marca (`primary`, `neutral`,
`accent`, `ink`) continuam existindo, mas o componente lê o **papel**, não o degrau:

| Papel | Token | Uso |
|---|---|---|
| Fundo do app | `bg-canvas` (`#FBFAF8`) | `body` e área de conteúdo |
| Superfície | `bg-surface` | card, gaveta, popover |
| Superfície rebaixada | `bg-surface-sunken` | card aninhado, trilho, segmentado, área de foto vazia |
| Ação principal | `bg-action`, `text-action-foreground` | `Button` padrão, link de texto, avançar do tour |
| Marca | `text-brand`, `bg-brand-soft`, `bg-blush` | "agora", item ativo, seleção, hoje na agenda |
| Ação destrutiva | `bg-destructive` (`--color-danger`, `#A12C2C`) | `Button variant="destructive"` |
| Avisos | `bg-{success,warning,danger,info}-bg`, `-fg`, `-border` | faixas e alertas |
| Ícone discreto | `text-neutral-500` | só ícone e texto de 18px ou mais |
| Borda | `border-input` no controle, `border-border` ou `neutral-200` no resto | input, textarea, select, botão `outline`, lista flutuante (conteúdo do select, menu, sugestões, lista do select paginado), tabela interna e divisória; card, gaveta e diálogo não têm borda |
| Foco | `ring-ring` (`--color-ring`, ink) | anel de 2px na mesma cor em todo o app, inclusive a área de soltar arquivo (12,5:1 no canvas, 10,4:1 no `brand-soft`); sobre superfície escura (comparador, ampliada de foto) o anel passa a `ink-text` |

**Cor por estado.** Cada status de atendimento tem um par `bg-status-<estado>-bg` e
`text-status-<estado>-fg` (`scheduled`, `confirmed`, `in-progress`, `completed`, `cancelled`,
`no-show`), todos com contraste AA. A cor nunca é o único sinal: o estado também tem ícone ou
forma própria. O mapeamento de status para rótulo, ícone e classes mora num lugar só,
`appointmentStatusTone(status)` (`shared/ui/components/StatusBadge/statusTones.ts`), e é dele
que leem o badge, o bloco e o card da agenda, a legenda e a visão de mês:

| Status | Sinal além da cor |
|---|---|
| Pendente | relógio (`Clock`) |
| Confirmado | check (`Check`) |
| Em atendimento | ponto `bg-brand` pulsando (`lux-pulse`, parado com `prefers-reduced-motion`) e borda brand de 2px no bloco e no card |
| Concluído | check duplo (`CheckCheck`) |
| Cancelado | `Ban`, hachura (`lux-hatch`, listra `--color-status-cancelled-hatch`) e nome riscado |
| Falta | alerta (`TriangleAlert`) |

Bloco e card ficam tingidos pelo par do estado, com `rounded-control` (10px); a faixa de 3px à
esquerda, no tom do texto, é só reforço.

**Raio, sombra e a regra do card.** Raios por função: `rounded-control` (10px: botão, input,
textarea, select), `rounded-card` (16px: card, diálogo e gaveta, nesta só nos cantos que ficam
para dentro da tela), `rounded-panel` (24px: herói e comparador) e `rounded-pill`
(badge, chip, filtro). Sombras tingidas de ink em três níveis: `shadow-card` (card padrão),
`shadow-raised` (hover de card clicável, herói) e `shadow-print` (gaveta, diálogo, comparador).
**Card com sombra não tem borda**; card dentro de card usa `bg-surface-sunken`, não uma segunda
sombra.

**Tipografia.** Plus Jakarta Sans para tudo, sem fonte monoespaçada (número alinhado é
`.lux-num`). A escala, com mínimo de 12px:

| Utilitário | Tamanho e peso | Uso |
|---|---|---|
| `text-hero` | clamp(28px, 4vw, 40px), 500 | saudação do painel |
| `text-display` | 28px, 600 | título de tela de acesso |
| `text-h1` | 24px, 600 | título de página; valores do resumo do paciente (`PatientMetrics`) |
| `text-h2` | 17px, 600 | título de seção e de card |
| `text-h3` | 13px, 500, caixa normal, `neutral-600` | rótulo |
| `text-stat` | clamp(28px, 3vw, 40px), 500; dentro do `LuxStatCard`, encolhe até 20px para caber no card | número de KPI |
| `text-body`, `text-body-sm`, `text-lead` | 15px, 13px, 15px | corpo |
| `text-caption` | 12px, `neutral-600` | legenda |
| `text-eyebrow` | 12px, 700, `primary-600` | **única** caixa-alta, uma por tela |
| `text-quote` | 30px, 600 | frase do painel de marca |

**Ícones.** `lucide-react` com traço de 1.75 (`--icon-stroke`), aplicado no `globals.css` a todo
`svg.lucide` que ficou no traço padrão; um `strokeWidth` explícito continua valendo. Tamanhos em
token: `size-icon-sm` (16px, em linha) e `size-icon-lg` (24px, tile).

**Movimento.** Duração sempre por token, nunca em milissegundo solto:

| Token | Valor | Uso |
|---|---|---|
| `--dur-instant` | 100ms | estado de toque (`active`) |
| `--dur-fast` | 160ms | hover, troca de aba, troca de tela, conteúdo depois do skeleton |
| `--dur-base` | 200ms | diálogo, overlay |
| `--dur-panel` | 280ms | gaveta |
| `--dur-celebrate` | 600ms | check desenhado ao concluir, um por ação |

As curvas são `--ease-lux` (entrada), `--ease-drawer` (gaveta) e `--ease-exit` (saída, que acelera
para fora). Na classe, `duration-(--dur-fast)`.

Entrada e saída das camadas, todas pelo `data-slot` no `globals.css` (sem `animate-in` nas
classes):

| Camada | Entra | Sai |
|---|---|---|
| gaveta (`sheet-content`) | desliza do lado com fade, `--dur-panel`, `--ease-drawer` | volta para o lado com fade, `--dur-base`, `--ease-exit` |
| overlay | fade, `--dur-base`, `--ease-lux` | fade, `--dur-fast`, `--ease-exit` |
| diálogo (`dialog-content`, `motion="rise"`, o padrão) | fade subindo 4px (`lux-rise`), `--dur-base`, `--ease-lux` | fade descendo 4px, `--dur-fast`, `--ease-exit` |
| diálogo com `motion="fade"` (fotos) | só fade | só fade |
| select (`select-content`) | fade com 4px vindo do gatilho, `--dur-fast`, `--ease-lux` | some na hora (o Radix desmonta o select ao fechar) |

A saída é sempre mais curta que a entrada.

Na troca de tela, só a entrada anima: o `template.tsx` do painel (`app/(private)`), do portal
(`app/(client)/portal`) e das telas públicas (`app/(public)`) envolve a tela no `RouteContent`
(`src/shared/ui/layout/RouteContent/`), um `div` com `data-slot="route-content"` que entra com
`lux-rise`, `--dur-fast` e `--ease-lux`. No painel, o cabeçalho, o menu e o aviso (o `AccessBanner`,
pelo `notice`) ficam no layout, fora dele, e não animam; no portal, ficam o cabeçalho e o menu. Nas
telas públicas, o layout é só um fragmento: a moldura de cada tela (o `AuthLayout` ou o contêiner
`min-h-dvh`) fica dentro da página e entra animada junto com ela. O template remonta quando muda o
segmento logo abaixo dele, então a entrada acontece entre itens do menu, e não ao abrir uma tela
dentro do mesmo item (de `/patients` para `/patients/123`).
Não há animação de saída nem View Transitions: o clique navega na hora. O `fill-mode` é
`backwards`, para o `transform` sair do `div` quando a entrada termina e ele não prender um
`position: fixed` de dentro da tela.

Com `prefers-reduced-motion`, tudo vira troca imediata, por três caminhos: entrada e saída de
gaveta, overlay, diálogo, select e aba, e a entrada de tela, caem para 1ms (`globals.css`); os
laços param com `animation: none` (o pulso `lux-pulse` do em atendimento e o shimmer `lux-shimmer`
do skeleton, que fica liso em `neutral-100`); e as transições de cor saem com
`motion-reduce:transition-none` (o tingimento do bloco e do card de agendamento). O Toaster já
desliga as transições dele com a mesma preferência.

**Tema.** Só o claro. O provider força `forcedTheme="light"`, e com o sistema operacional em modo
escuro o `<html>` recebe `light` e `color-scheme: light`. Um `dark:` escrito em componente não
ativa nunca.

A regra: **nenhum hex hardcoded em componente**. `bg-[#A83A52]` congela um valor que o token já
carrega — quando a paleta mudar, o hex fica para trás. O mesmo vale para valores mágicos de
espaçamento/fonte (`text-[18px]`): usa-se a escala do tema, que no Tailwind v4 aceita frações
(`size-4.5` são os 18px, sem valor arbitrário).

### Duas armadilhas do arquivo de tokens

**`bg-accent` sem degrau não é a família Sage.** As escalas convivem com os aliases que os
componentes shadcn consomem (`bg-background`, `bg-muted`, `bg-accent`, `border-input`…), e ali
`accent` é o que o shadcn chama de superfície discreta de realce: o hover de `Button variant="ghost"`
e `outline`, e o item focado do `Select`. Ele vale `neutral-100`. Para a cor de marca, sempre o
degrau explícito (`bg-accent-600`, `text-accent-800`).

**A cor do utilitário vence a cor da escala no mesmo `className`.** Só `.text-h3`, `.text-stat`,
`.text-caption` e `.text-eyebrow` declaram `color`, e nelas `className="text-caption text-neutral-400"` ignora a
cor do token, porque o utilitário de cor vem depois no CSS. É como o valor errado sobrevive a uma
troca de token.

### A escala tipográfica vive em dois lugares, e os dois andam juntos

A escala é definida com `@utility` em `globals.css` **e** declarada no grupo `font-size` do `cn()`
(`shared/lib/utils.ts`). Mexer num lado sem o outro não resolve nada:

- **Lado CSS.** Em `@layer components` a variante (`sm:text-body-sm`) sequer gerava regra; com
  `@utility` ela gera. O que **não** muda é a disputa dentro do mesmo `className`: as classes de
  texto da escala são emitidas antes de `text-sm` e das cores, que por isso continuam vencendo
  tamanho e cor, como no parágrafo acima. `@utility` troca o mecanismo (precedência de camada por
  ordem de emissão), não o resultado.
- **Lado JS.** Sem a declaração no `extendTailwindMerge`, o `tailwind-merge` classifica
  `text-caption` como **cor** de texto e a **remove do DOM** quando há um `text-<cor>` depois dela
  no mesmo `cn()`. O elemento cai no tamanho herdado, sem erro de compilação, sem lint e sem teste
  vermelho. Esse lado não é consertável no CSS.

Corolário: **todo utilitário de token com nome próprio** entra nos dois lugares. As falhas diferem:
a escala é classificada como cor e **removida**; o `tracking-brand`, desconhecido, nunca é
deduplicado e sobrevive ao lado do `tracking-tight` que deveria substituí-lo. Por isso os raios,
as sombras e os `size-icon-*` também estão declarados ali. E,
como as classes da escala passaram a ser um grupo só, `cn("text-h2 text-sm")` descarta o `text-h2`:
se o que se queria dali era o peso, escreva `font-semibold`.

## Primitivas — `src/shared/ui/`

Dois conjuntos, ambos exportados **apenas** pelo barrel:

- **Base (shadcn/ui + Radix)** em `src/shared/ui/primitives/`: `Button`, `Card`, `Input`,
  `Label`, `Select`, `Sheet`, `Avatar`, `Separator`, `Textarea` — acessibilidade e comportamento
  vêm do Radix; a aparência vem dos tokens.
- **Primitivas Lux\*** (identidade do produto): `LuxBadge` (variantes semânticas),
  `LuxStatusBadge` (mapeia status de agendamento → badge), `LuxStatCard` (KPIs), `LuxPageHeader`,
  `LuxAppointmentCard`, `LuxConflictBanner`, `LuxEmptyState`, `LuxAvatar`, `LuxDrawer` (drawer
  lateral padrão para todos os formulários — documento 4).

### Catálogo

Primitivas base, em `src/shared/ui/primitives/`:

| Import | Descrição |
|---|---|
| `Button` | Botão de ação; a variante `default` sai em `bg-action` (ink). Raio `rounded-control` (10px) em todas as variantes e tamanhos; um `rounded-*` no `className` substitui. Ao pressionar, encolhe para 98% em `--dur-instant` (sem escala com `prefers-reduced-motion`); 44px de alvo em `pointer: coarse` |
| `Card`, `CardHeader`, `CardContent`, `CardFooter`, `CardTitle`, `CardDescription` | Card container sem borda (`CARD_FRAME`). `hero` troca para `rounded-panel` com `shadow-raised`; `clickable` sobe para `shadow-raised` no hover e com foco dentro, com `cursor-pointer`. O tipo não aceita `hero` e `clickable` juntos: o herói não é clicável, e o link para o detalhe vai num botão ou link dentro dele. O `CardTitle` é um `h2` em `text-h2`, o mesmo título das seções das Configurações que não são card |
| `Input`, `Textarea`, `Label` | Campos e rótulo de formulário |
| `Select`, `SelectTrigger`, `SelectContent`, `SelectItem`, `SelectValue`, `SelectLabel` | Dropdown do Radix |
| `Sheet`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription` | Painel lateral |
| `Avatar`, `AvatarImage`, `AvatarFallback` | Avatar do Radix |
| `Separator` | Divisor horizontal/vertical |
| `ControlledSelect` | O `Select` do Radix ligado ao React Hook Form por `control` e `name`; `emptyLabel` para a opção vazia e `fallbackLabel` para valor fora do catálogo (registro inativo que não pode sumir do campo ao editar). Ignora o valor vazio que o `select` oculto do Radix devolve dentro de um `form` quando o valor chega antes das opções (um `reset` na montagem), para não apagar o campo |
| `NativeSelect` | `<select>` nativo com a mesma moldura do `SelectTrigger`, para quando a lista é longa demais para um listbox. As Configurações não usam: fuso, horários de funcionamento e papel (`RoleField`) saem no `Select` do Radix; na grade de horários, sem rótulo visível por campo, o `SelectTrigger` leva o `aria-label` |

Primitivas Lux\*, que carregam a identidade do produto:

| Import | Descrição |
|---|---|
| `LuxBadge` | Pílula (`rounded-pill`) semântica: `primary`, `success`, `warning`, `danger`, `info`, `neutral`; aceita `dot` e `icon` |
| `LuxStatusBadge` | Pílula do status de agendamento, com o ícone e o rótulo de `appointmentStatusTone` |
| `LuxStatusIcon` | Só o ícone do status (o ponto pulsando no em atendimento), decorativo; quem usa põe o rótulo ao lado ou em `sr-only` |
| `LuxStatCard` | Card de KPI sem borda: `label`, `value` em `text-stat`, `delta` opcional (com seta) e `sub`; `hero` e `clickable` como no `Card`, com a mesma exclusão no tipo; o link do herói vai no slot `action`. A moldura não corta o conteúdo (sem `overflow-hidden`), para o anel de foco do botão no `action` aparecer inteiro; `min-w-0` mantém o card encolhendo na grade. O número cabe no card: a moldura é `@container` e o valor texto ou número recebe `--stat-fit` (em `cqi`, de `statFit` em `shared/lib/stat-fit.ts`, pela largura estimada dos glifos da Plus Jakarta Sans 500). O `text-stat` usa o menor entre esse valor e a escala de sempre, nunca abaixo de 20px, o menor tamanho que ainda fica acima do `text-h2` (17px) e mantém o número como o maior texto do card. Se nem a 20px couber, o valor quebra a linha (`wrap-anywhere`) em vez de ser cortado ou invadir o vizinho. Fora do card, sem `--stat-fit`, o `text-stat` não muda |
| `LuxIconTile` | Quadrado de 40px (`size="md"`, padrão) ou 48px (`size="lg"`, o do vazio de primeiro uso), raio 12, com o ícone em `size-icon-lg`; `tone` `blush` (padrão) ou `accent`. Decorativo (`aria-hidden`): em vazio, cabeçalho de seção e item de atividade |
| `LuxPageHeader` | Cabeçalho de página: `title`, `subtitle` e slot `actions` à direita; `hero` põe o título em `text-hero` (saudação do painel) |
| `LuxAppointmentCard` | Linha de agendamento tingida pelo status, com o `LuxStatusBadge` |
| `LuxConflictBanner` | Aviso de conflito de recurso, com `onResolve` e `onDismiss` |
| `LuxEmptyState` | Estado vazio centralizado, em três tipos pela prop `variant` (ver "Os três vazios" abaixo). Sem `variant`, o círculo neutro de antes: ícone, título, mensagem e ação |
| `LuxAvatar` | Avatar com iniciais; tamanhos `sm`, `md`, `lg`, `xl`; cor derivada do nome por `avatarColor(name)`. As iniciais (`initials`) são a primeira letra das duas primeiras palavras, em maiúscula e com o acento ("Ângela Souza" vira "ÂS"); nome de uma palavra dá uma letra só, e nome vazio dá texto vazio |
| `LuxDrawer` | Drawer lateral (30vw, mínimo 340px, máximo 600px) sobre o `Sheet`; padrão de todo formulário |
| `LuxTable`, `LuxTh`, `LuxTr`, `LuxTd` | Tabela do produto; nenhuma tela monta `<table>` cru |
| `LuxPagination` | Paginação numerada das listas; nenhuma tela monta a sua |
| `LuxToggle` | Chave de ativo/inativo dos cadastros: `role="switch"` com `aria-label` próprio |
| `LuxSegmentedControl` | Alternância de visão em pílulas (dia, semana, mês), no trilho `surface-sunken` igual ao das `Tabs` `pill` |
| `LuxConfirmDialog` | Diálogo de confirmação de ação destrutiva; `confirmDisabled` trava até a digitação exigida |
| `LuxPatientIdentityCard` | Cartão de identificação do paciente no topo do prontuário e da ficha do paciente |
| `LuxSuggestInput` | Campo com sugestões do vocabulário da clínica |
| `LuxClientSearch` | Busca de paciente com lista de resultados clicáveis (`{id, name}`); recebe o termo, os resultados e os estados de busca por props, e é alimentado pelo `useClientSearch`. Com o foco no campo e o campo vazio, a lista abre com os resultados recebidos; o `useClientSearch` sem termo busca as 10 primeiras pacientes (`per_page=10`) e, com termo, busca por `search` |
| `LuxPhotoLightbox` | Ampliação de foto do antes e depois |
| `LuxclinMark`, `LuxclinWordmark` | Símbolo e assinatura da marca |
| `LuxclinSparkle` | Só os dois brilhos do símbolo, decorativos (`aria-hidden`), na cor do texto (`text-brand`, por exemplo). Vive em `primitives/lux-sparkle.tsx`, de onde o `LuxclinMark` tira os mesmos paths |
| `LuxSkeleton` e derivados (`LuxListSkeleton`, `LuxLinesSkeleton`, `LuxCardGridSkeleton`, `LuxCardSkeleton`, `LuxBlockSkeleton`, `LuxStatCardSkeleton`, `LuxTableSkeleton`) | Carregamento com o shimmer quente `lux-shimmer`: base `neutral-100` com o brilho em `blush` passando; parado e liso com `prefers-reduced-motion`. Os que recebem `label` (`LuxListSkeleton`, `LuxLinesSkeleton`, `LuxCardGridSkeleton`, `LuxCardSkeleton`, `LuxBlockSkeleton` e `LuxTableSkeleton`) anunciam o carregamento uma vez só, num `output` com o `label` em `sr-only`, e as formas ficam `aria-hidden`. O `LuxSkeleton` solto e o `LuxStatCardSkeleton` (com `hero` para a forma do herói) são só forma, `aria-hidden` e sem anúncio: quem os usa anuncia o carregamento por conta própria. `LuxCardSkeleton` desenha `rows` cards (`CARD_FRAME`) preenchidos pelo shimmer, com a altura no `className`; `LuxBlockSkeleton` é um bloco só, com a forma no `className` (o carregando dos gráficos). O `LuxListSkeleton` já vem num card: dentro de um `Card`, use o `LuxLinesSkeleton`. Nenhuma tela usa `animate-pulse` |

Os formulários de criação vivem nas features e seguem o `LuxDrawer`: `NewAppointmentDrawer` em
`features/appointments/components/` e `NovoPacienteDrawer` em `features/patients/components/`.

### Os três vazios

| `variant` | Quando | Forma |
|---|---|---|
| `first-use` | lista ainda sem cadastro: o convite | `LuxIconTile` blush de 48px sobre as elipses da marca (`brand-soft` e `white/35`), título em `text-h2` com o benefício, mensagem e uma ação. A `action` é opcional de propósito: quem não pode criar vê o mesmo convite, sem a ação |
| `all-clear` | dia livre ou tudo feito: a recompensa | frase calma em `text-h2`, o brilho do logo (`LuxclinSparkle`) em `brand` e, opcional, um número em `text-stat` com rótulo (`stat={{ value, label }}`). Sem ação |
| `no-results` | busca ou filtro sem resultado | compacto, sem ilustração, ícone em `neutral-500` (`SearchX` por padrão) e, com `onClearSearch`, o botão "Limpar busca"; uma `action` própria substitui o botão |

### Avisos (Toaster)

O `Toaster` do `sonner` vive em `shared/providers` sem `richColors`: todo aviso sai na superfície
branca, sem borda, com `shadow-raised`, raio `radius-card`, a fonte do app e o texto em
`neutral-800` (descrição em `neutral-600`); a ação do aviso sai em `action` (ink). O tipo aparece
pelo ícone lucide, com forma e cor próprias: sucesso `CircleCheck` em `success-fg`, erro `CircleX`
em `danger`, aviso `TriangleAlert` em `warning-fg`, informação `Info` em `info-fg`. Os estilos
ficam no `globals.css`, presos à classe `lux-toaster`.

### Gráficos ficam num segundo ponto de entrada

As primitivas de gráfico vivem em `@/shared/ui/charts` e **não** são reexportadas pelo barrel
principal, de propósito: o `recharts` arrasta redux, immer e d3 como dependências de runtime, e um
import estático a partir do barrel colocava cerca de 158 KB de biblioteca de gráfico no First Load
JS de toda tela, `/login` inclusive.

| Import | Descrição |
|---|---|
| `LuxChartContainer` | Envolve o `ResponsiveContainer`; cada chave de `config` vira a CSS var `--chart-<chave>`, então a cor da série sai do token (`fill="var(--chart-revenue)"`). Declare `config` fora do render; a altura vem do `className` do consumidor |
| `LuxChartTooltip`, `LuxChartTooltipContent` | O `Tooltip` do recharts com o conteúdo estilizado; `formatValue` para moeda e `labelFormatter` para o rótulo do eixo |
| `CHART_COLORS` | Sequência categórica de séries; o último tom é o `CHART_NEUTRAL` |
| `CHART_NEUTRAL` | Tom sem peso semântico, para agrupamentos do tipo "outros", para o agregado não competir com categoria real. Referencie pelo nome, não pela última posição de `CHART_COLORS` |

Essa pasta é também onde mora **gráfico compartilhado por mais de uma tela**, mesmo quando ele busca
os próprios dados: o `DailyRevenueChart` é o precedente, usado pela tela financeira e pelo dashboard
da clínica. Ele é deliberadamente **não** reexportado pelo `charts/index.ts`; o consumidor carrega
com `dynamic(() => import("@/shared/ui/charts/DailyRevenueChart"))`, e assim o `recharts` fica
naquele chunk.

Tudo que puxa `recharts` atrás dessa única pasta é o que mantém a política de bundle aplicável: um
arquivo aqui já se entende como fora do barrel, enquanto o mesmo arquivo em `ui/components/`
convidaria alguém a "consertar" exportando.

### Por que importar só pelo barrel (`@/shared/ui`)

O `src/shared/ui/index.ts` é a interface pública do Design System:

```ts
// Barrel export do design system — SEMPRE importe de @/shared/ui
// NUNCA importe diretamente de @/shared/ui/primitives/*
export { Button, buttonVariants } from "./primitives/button";
```

Importar direto de `primitives/*` acopla a feature à estrutura interna da pasta — o barrel
permite reorganizar/substituir a implementação de uma primitiva sem tocar em nenhuma feature.
É a mesma lógica das interfaces de Repository no backend: dependa do contrato, não da estrutura.

### A regra de composição

Antes de criar um componente visual novo numa feature, a pergunta é: **existe uma primitiva Lux\*
ou base que resolve?** Componente ad-hoc que replica uma primitiva é dívida visual — e se um
componente de feature se mostra genérico o bastante para outra feature, ele é promovido a
`shared/ui` (e ganha cara de primitiva), nunca importado entre features (documento 1).

## Layout de aplicação — `src/shared/ui/layout/AppLayout/`

`AppLayout` compõe `Sidebar` (240px, grupos de navegação definidos em `nav-config.ts`, props
`counts`, `user` e `onLogout`) + `TopBar` (56px, com busca, ajuda, notificações e avatar) + `main`,
usado pelo layout das rotas privadas (`app/(private)/layout.tsx`). Os quatro são exportados pelo
barrel, assim como o `RouteContent`, que envolve a tela dentro do `main` pelo
`app/(private)/template.tsx`. `NavLink` é active-aware: destaque `bg-primary-50`, barra rose à esquerda e
`aria-current="page"`. Páginas privadas começam com `LuxPageHeader` e usam `LuxEmptyState` para
estados vazios — os estados de tela (vazio, loading, erro, sucesso) fazem parte do design, não são
improvisação por página.

A barra do item ativo é posicionada em offset negativo, e o `<nav>` rola na vertical. Como
`overflow-y: auto` promove o eixo horizontal a `auto` e o clipe acontece na padding box, o `nav`
precisa de `-mx-2.5 px-2.5` para a barra continuar sendo pintada. Mexer no padding do `nav` sem isso
apaga o indicador e nenhum teste percebe.

A raiz do shell (`AppLayout`) e o `main` são `relative` de propósito. Um descendente
`position: absolute` sem ancestral posicionado (o `sr-only`, o select escondido do Radix) escapa do
`overflow-hidden` do shell `h-dvh` e estica o documento, e aí a roda sobre a sidebar rola a página
além do shell. Pelo mesmo motivo, o `nav` da sidebar tem `overscroll-contain`: a rolagem que chega
ao fim da lista para nele e não passa para a página. Tirar o `relative` de qualquer um dos dois ou o
`overscroll-contain` do `nav` devolve a rolagem da página inteira.

## Layout das telas de acesso — `src/shared/ui/layout/AuthLayout/`

`AuthLayout` é a moldura de login, recuperação e redefinição de senha (pelo `SignInLayout` da
feature `auth`), do cadastro público em `/register` (pelo `RegisterClinicFlow`) e do cadastro do
paciente em `/register/patient` (pelo `PatientRegistrationFlow`). Divide a tela em duas colunas: à esquerda o
painel de marca na família `ink`, com a frase `quote` (um `<em>` dentro dela sai em
`primary-200`), o `subtitle` e os selos de segurança; à direita o cabeçalho com o `topSlot` (o link
que alterna entre entrar e cadastrar, ou volta para o login), o `children` centralizado, o
`bottomSlot` logo abaixo dele (no login, o link de cadastro do paciente) e o rodapé. Abaixo de `lg`
o painel some, o cabeçalho passa a mostrar só a marca e o `topSlot` desce para baixo do `children`,
centralizado e antes do `bottomSlot`. O `topSlot` é renderizado nos dois lugares e o que não vale
para a largura fica com `display: none`, fora da árvore de acessibilidade. Quando o `children` já
tem um link para o login marcado com `data-login-link` (o botão "Já tenho conta — entrar" do
`PatientLinkNotice`), a cópia de baixo do `topSlot` também some, para a tela não ficar com dois
links seguidos para o mesmo lugar; a de cima, a partir de `lg`, continua. Com toque
(`pointer-coarse:`), os links do rodapé e o `AuthSwitchLink` têm 44px de altura.

O rodapé aponta Termos e Privacidade para a landing, em nova aba, com a base vinda de
`NEXT_PUBLIC_LANDING_URL` (`shared/lib/legalLinks.ts`). O ano do copyright chega pela prop
`copyrightYear`, calculada no servidor: no `/register` o layout é renderizado por um componente
client, e um `new Date()` ali seria avaliado de novo na hidratação, com o relógio e o fuso do
navegador — na virada do ano o texto diverge do HTML do servidor.

## Convenções complementares

- Ícones: `lucide-react`. Toasts: `sonner` (`toast.success()`/`toast.error()`).
- Tema travado no claro pelo `next-themes` (`forcedTheme="light"` em `shared/providers`); não há
  alternância de tema.
- Classes condicionais com `cn()` (`src/shared/lib/utils.ts`) — nunca template strings manuais.
- Números alinhados usam `tabular-nums`/`.lux-num` (não `font-mono`).
- `console.log` não sobrevive a commit.

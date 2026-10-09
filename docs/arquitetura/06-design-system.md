# 6. Design System Luxclin

## O problema

Sem um sistema de design, cada tela resolve cor, espaçamento e componente do seu jeito — o
produto vira uma colagem e cada ajuste visual exige caçar valores hardcoded pelo código. O
Design System centraliza essas decisões em dois níveis: **tokens** (os valores) e **primitivas**
(os componentes que os aplicam).

## Tokens — `src/app/globals.css` (Tailwind v4 `@theme`)

As cores e a tipografia do produto são definidas como design tokens e viram classes Tailwind:

```
Primária (Rose Quartz): bg-primary-{50..900}   → principal: #A83A52
Neutra (Warm Slate):    bg-neutral-{50..900}
Acento (Sage):          bg-accent-{50..900}
Painel escuro (Ink):    bg-ink  bg-ink-soft  text-ink-text  text-ink-muted  border-ink-line
                        (painel de marca das telas de acesso)
Semânticas:             bg-success-bg/fg/border   bg-warning-bg/fg/border
                        bg-danger-bg/fg/border    bg-info-bg/fg/border
Tipografia:             .text-display .text-h1 .text-h2 .text-h3
                        .text-stat .text-body .text-body-sm .text-caption .lux-num
                        .text-eyebrow .text-quote .text-lead   (telas de acesso)
```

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
deduplicado e sobrevive ao lado do `tracking-tight` que deveria substituí-lo. E,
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
| `Button` | Botão de ação; a variante `default` sai em `#A83A52` |
| `Card`, `CardHeader`, `CardContent`, `CardFooter`, `CardTitle`, `CardDescription` | Card container |
| `Input`, `Textarea`, `Label` | Campos e rótulo de formulário |
| `Select`, `SelectTrigger`, `SelectContent`, `SelectItem`, `SelectValue`, `SelectLabel` | Dropdown do Radix |
| `Sheet`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription` | Painel lateral |
| `Avatar`, `AvatarImage`, `AvatarFallback` | Avatar do Radix |
| `Separator` | Divisor horizontal/vertical |
| `ControlledSelect` | O `Select` do Radix ligado ao React Hook Form por `control` e `name`; `emptyLabel` para a opção vazia e `fallbackLabel` para valor fora do catálogo (registro inativo que não pode sumir do campo ao editar) |
| `NativeSelect` | `<select>` nativo com a mesma moldura do `SelectTrigger`, para quando o rótulo visível do `ControlledSelect` não cabe (grade de horários) ou a lista é longa demais para um listbox |

Primitivas Lux\*, que carregam a identidade do produto:

| Import | Descrição |
|---|---|
| `LuxBadge` | Badge semântico: `primary`, `success`, `warning`, `danger`, `info`, `neutral`; aceita `dot` |
| `LuxStatusBadge` | Mapeia `AppointmentStatus` (`confirmed`, `pending`, `cancelled`, `done`, `inprogress`) para `LuxBadge` |
| `LuxStatCard` | Card de KPI: `label`, `value`, `delta` opcional (com seta) e `sub` |
| `LuxPageHeader` | Cabeçalho de página: `title`, `subtitle` e slot `actions` à direita |
| `LuxAppointmentCard` | Linha de agendamento com borda esquerda por status |
| `LuxConflictBanner` | Aviso de conflito de recurso, com `onResolve` e `onDismiss` |
| `LuxEmptyState` | Estado vazio centralizado: ícone, título, mensagem e ação |
| `LuxAvatar` | Avatar com iniciais; tamanhos `sm`, `md`, `lg`, `xl`; cor derivada do nome por `avatarColor(name)` |
| `LuxDrawer` | Drawer lateral (30vw, mínimo 340px, máximo 600px) sobre o `Sheet`; padrão de todo formulário |
| `LuxTable`, `LuxTh`, `LuxTr`, `LuxTd` | Tabela do produto; nenhuma tela monta `<table>` cru |
| `LuxPagination` | Paginação numerada das listas; nenhuma tela monta a sua |
| `LuxToggle` | Chave de ativo/inativo dos cadastros: `role="switch"` com `aria-label` próprio |
| `LuxSegmentedControl` | Alternância de visão em pílulas (dia, semana, mês) |
| `LuxConfirmDialog` | Diálogo de confirmação de ação destrutiva; `confirmDisabled` trava até a digitação exigida |
| `LuxPatientIdentityCard` | Cartão de identificação do paciente no topo do prontuário |
| `LuxSuggestInput` | Campo com sugestões do vocabulário da clínica |
| `LuxClientSearch` | Busca de paciente com lista de resultados clicáveis (`{id, name}`); recebe o termo, os resultados e os estados de busca por props, e é alimentado pelo `useClientSearch` |
| `LuxPhotoLightbox` | Ampliação de foto do antes e depois |
| `LuxclinMark`, `LuxclinWordmark` | Símbolo e assinatura da marca |

Os formulários de criação vivem nas features e seguem o `LuxDrawer`: `NewAppointmentDrawer` em
`features/appointments/components/` e `NovoPacienteDrawer` em `features/patients/components/`.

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
barrel. `NavLink` é active-aware: destaque `bg-primary-50`, barra rose à esquerda e
`aria-current="page"`. Páginas privadas começam com `LuxPageHeader` e usam `LuxEmptyState` para
estados vazios — os estados de tela (vazio, loading, erro, sucesso) fazem parte do design, não são
improvisação por página.

A barra do item ativo é posicionada em offset negativo, e o `<nav>` rola na vertical. Como
`overflow-y: auto` promove o eixo horizontal a `auto` e o clipe acontece na padding box, o `nav`
precisa de `-mx-2.5 px-2.5` para a barra continuar sendo pintada. Mexer no padding do `nav` sem isso
apaga o indicador e nenhum teste percebe.

## Layout das telas de acesso — `src/shared/ui/layout/AuthLayout/`

`AuthLayout` é a moldura de login, recuperação e redefinição de senha (pelo `SignInLayout` da
feature `auth`) e do cadastro público em `/register`. Divide a tela em duas colunas: à esquerda o
painel de marca na família `ink`, com a frase `quote` (um `<em>` dentro dela sai em
`primary-200`), o `subtitle` e os selos de segurança; à direita o cabeçalho com o `topSlot` (o link
que alterna entre entrar e cadastrar), o `children` centralizado e o rodapé. Abaixo de `lg` o
painel some e o cabeçalho passa a mostrar a marca.

O rodapé aponta Termos e Privacidade para a landing, em nova aba, com a base vinda de
`NEXT_PUBLIC_LANDING_URL` (`shared/lib/legalLinks.ts`). O ano do copyright chega pela prop
`copyrightYear`, calculada no servidor: no `/register` o layout é renderizado por um componente
client, e um `new Date()` ali seria avaliado de novo na hidratação, com o relógio e o fuso do
navegador — na virada do ano o texto diverge do HTML do servidor.

## Convenções complementares

- Ícones: `lucide-react`. Toasts: `sonner` (`toast.success()`/`toast.error()`).
- Tema claro/escuro via `next-themes`; toggle em `shared/ui/components/ThemeToggle/`.
- Classes condicionais com `cn()` (`src/shared/lib/utils.ts`) — nunca template strings manuais.
- Números alinhados usam `tabular-nums`/`.lux-num` (não `font-mono`).
- `console.log` não sobrevive a commit.

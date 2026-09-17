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
Semânticas:             bg-success-bg/fg/border   bg-warning-bg/fg/border
                        bg-danger-bg/fg/border    bg-info-bg/fg/border
Tipografia:             .text-display .text-h1 .text-h2 .text-h3
                        .text-body-sm .text-caption .lux-num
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

**Classe de `@layer components` perde para utilitário no mesmo `className`**, porque camada
posterior vence independentemente de especificidade. Na escala tipográfica só `.text-h3` e
`.text-caption` declaram `color`, e nas duas `className="text-caption text-neutral-400"` ignora a
cor do token. Escrever a classe da escala e deixar o utilitário do lado é como o valor errado
sobrevive a uma troca de token.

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

## Convenções complementares

- Ícones: `lucide-react`. Toasts: `sonner` (`toast.success()`/`toast.error()`).
- Tema claro/escuro via `next-themes`; toggle em `shared/ui/components/ThemeToggle/`.
- Classes condicionais com `cn()` (`src/shared/lib/utils.ts`) — nunca template strings manuais.
- Números alinhados usam `tabular-nums`/`.lux-num` (não `font-mono`).
- `console.log` não sobrevive a commit.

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
espaçamento/fonte (`text-[18px]`): usa-se a escala do tema.

## Primitivas — `src/shared/ui/`

Dois conjuntos, ambos exportados **apenas** pelo barrel:

- **Base (shadcn/ui + Radix)** em `src/shared/ui/primitives/`: `Button`, `Card`, `Input`,
  `Label`, `Select`, `Sheet`, `Avatar`, `Separator`, `Textarea` — acessibilidade e comportamento
  vêm do Radix; a aparência vem dos tokens.
- **Primitivas Lux\*** (identidade do produto): `LuxBadge` (variantes semânticas),
  `LuxStatusBadge` (mapeia status de agendamento → badge), `LuxStatCard` (KPIs), `LuxPageHeader`,
  `LuxAppointmentCard`, `LuxConflictBanner`, `LuxEmptyState`, `LuxAvatar`, `LuxDrawer` (drawer
  lateral padrão para todos os formulários — documento 4).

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

`AppLayout` compõe `Sidebar` (240px, grupos de navegação definidos em `nav-config.ts`) + `TopBar`
(56px) + `main`, usado pelo layout das rotas privadas (`app/(private)/layout.tsx`). `NavLink` é
active-aware (destaque `bg-primary-50` + indicador lateral). Páginas privadas começam com
`LuxPageHeader` e usam `LuxEmptyState` para estados vazios — os estados de tela (vazio, loading,
erro, sucesso) fazem parte do design, não são improvisação por página.

## Convenções complementares

- Ícones: `lucide-react`. Toasts: `sonner` (`toast.success()`/`toast.error()`).
- Tema claro/escuro via `next-themes`; toggle em `shared/ui/components/ThemeToggle/`.
- Classes condicionais com `cn()` (`src/shared/lib/utils.ts`) — nunca template strings manuais.
- Números alinhados usam `tabular-nums`/`.lux-num` (não `font-mono`).
- `console.log` não sobrevive a commit.

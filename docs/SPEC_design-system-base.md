# SPEC · DS-BASE — Implementação do Design System Luxclin

> **Jira:** [LUX-115](https://gabhenkar.atlassian.net/browse/LUX-115)
> **Sprint:** 5
> **Prioridade:** High
> **Stack:** Next.js App Router · Tailwind CSS v4 · shadcn/ui · react-hook-form · zod · lucide-react · date-fns · sonner
> **Handoff:** `design_handoff_luxclin/00_base/`

---

## Visão Geral

Implementar a camada base do Design System Luxclin, cobrindo tokens de design, componentes primitivos reutilizáveis, layout AppShell e drawers de formulário — garantindo consistência visual em todas as telas do produto.

A implementação segue a **ordem obrigatória**: Setup → Primitivos → AppShell → Drawers.

---

## Fase 1 — Setup + Tokens (`01_setup_tokens.md`)

### 1.1 Dependências shadcn/ui

- [ ] Inicializar shadcn/ui com `pnpm dlx shadcn@latest init`
- [ ] Adicionar componentes shadcn: `button`, `input`, `textarea`, `select`, `label`, `badge`, `avatar`, `card`, `tabs`, `sheet`, `dialog`, `tooltip`, `dropdown-menu`, `table`, `separator`, `switch`, `checkbox`, `radio-group`, `form`, `sonner`, `skeleton`, `popover`, `calendar`, `command`
- [ ] Instalar bibliotecas auxiliares: `lucide-react`, `date-fns`, `clsx`, `tailwind-merge`

### 1.2 Configuração de Fontes

- [ ] Importar `Plus_Jakarta_Sans` (weights: 400/500/600/700) via `next/font/google` em `src/app/layout.tsx`
- [ ] Importar `JetBrains_Mono` (weights: 400/500) via `next/font/google`
- [ ] Aplicar variáveis CSS `--font-sans` e `--font-mono` na tag `<html>`

### 1.3 Tokens de Design em `globals.css` (Tailwind v4 `@theme`)

- [ ] Paleta **Primary – Rose Quartz**: tokens de `primary-50` a `primary-900` (cor principal `#A83A52`)
- [ ] Paleta **Neutral – Warm Slate**: tokens de `neutral-50` a `neutral-900`
- [ ] Paleta **Accent – Sage**: tokens de `accent-50` a `accent-900`
- [ ] Cores semânticas: `success-bg/fg/border`, `warning-bg/fg/border`, `danger-bg/fg/border`, `info-bg/fg/border`
- [ ] Aliases shadcn: `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `destructive-foreground`, `border`, `input`, `ring`
- [ ] Tipografia: escala com `.text-display`, `.text-h1`, `.text-h2`, `.text-h3`, `.text-body-sm`, `.text-caption`
- [ ] Radius: `--radius-sm` (6px), `--radius-md` (8px), `--radius-lg` (12px)
- [ ] Shadows: `--shadow-sm`, `--shadow-md`, `--shadow-lg`
- [ ] Easing: `--ease-lux` e `--ease-drawer`
- [ ] Classe utilitária `.lux-num` para `font-variant-numeric: tabular-nums`

### 1.4 Utilitários em `lib/utils.ts`

- [ ] Confirmar/criar função `cn()` com `clsx` + `tailwind-merge`
- [ ] Adicionar `formatBRL()` — formatação de moeda pt-BR
- [ ] Adicionar `formatDate()` — formatação de data pt-BR
- [ ] Adicionar `initials()` — extrai iniciais de nome completo

### 1.5 Validação da Fase 1

- [ ] Renderizar `<Button>Salvar</Button>` e confirmar: fundo `#A83A52`, texto branco, fonte Plus Jakarta Sans, raio 8px

---

## Fase 2 — Primitivos e Componentes Atômicos (`02_componentes.md`)

> Todos os componentes ficam em `src/shared/ui/primitives/` seguindo a arquitetura FSD do projeto.

### 2.1 `LuxBadge` — `lux-badge.tsx`

- [ ] Implementar variantes: `primary`, `success`, `warning`, `danger`, `info`, `neutral`
- [ ] Suportar prop `dot?: boolean` para bolinha colorida
- [ ] Exportar tipo `LuxBadgeVariant`

### 2.2 `LuxStatusBadge` — `lux-status-badge.tsx`

- [ ] Mapear status `confirmed | pending | cancelled | done | inprogress` para variantes de `LuxBadge`
- [ ] Exportar tipo `AppointmentStatus`

### 2.3 `LuxStatCard` — `lux-stat-card.tsx`

- [ ] Exibir `label`, `value`, `delta` com seta direcional (`ArrowUp`/`ArrowDown` do lucide)
- [ ] Aplicar cor verde para `deltaDir="up"` e vermelho para `"down"`
- [ ] Suportar `sub` como sub-label abaixo do valor

### 2.4 `LuxPageHeader` — `lux-page-header.tsx`

- [ ] Renderizar `title` (`.text-h1`) e `subtitle` opcional
- [ ] Slot `actions` alinhado à direita para botões de ação da página

### 2.5 `LuxAppointmentCard` — `lux-appointment-card.tsx`

- [ ] Exibir `time`, `duration`, `patient`, `service`, `professional`, `room`
- [ ] Borda lateral colorida por status via `borderColors` map
- [ ] Integrar `LuxStatusBadge` sem dot
- [ ] Suportar `onClick` com `cursor-pointer`

### 2.6 `LuxConflictBanner` — `lux-conflict-banner.tsx`

- [ ] Exibir ícone `AlertTriangle`, `title` e `message` em fundo `warning-bg`
- [ ] Botão "Resolver" (`onResolve`) e ícone de dispensar (`onDismiss`) opcionais

### 2.7 `LuxEmptyState` — `lux-empty-state.tsx`

- [ ] Slot `icon` com fallback para `FileText`
- [ ] Exibir `title`, `message` e slot de `action`

### 2.8 `LuxAvatar` — `lux-avatar.tsx`

- [ ] Wrapper do shadcn `Avatar` com fallback de iniciais usando `initials()`
- [ ] Sizes: `sm` (28px), `md` (36px), `lg` (48px), `xl` (64px)
- [ ] Prop `color` para customizar fundo do fallback
- [ ] Exportar `AVATAR_COLORS` — paleta de 8 cores para variar em listas

### 2.9 Validação da Fase 2

- [ ] Criar `app/_test/page.tsx` renderizando todos os 8 primitivos no navegador
- [ ] Confirmar visual de cada componente
- [ ] **Apagar** `app/_test/page.tsx` ao finalizar

---

## Fase 3 — Layout AppShell (`03_layout_appshell.md`)

> Arquivos em `src/shared/ui/layout/` e `src/app/(private)/layout.tsx`.

### 3.1 Configuração de Navegação — `nav-config.ts`

- [ ] Criar interface `NavItem` com `href`, `label`, `icon`, `countKey?`
- [ ] Criar interface `NavGroup` com `label` e `items`
- [ ] Definir constante `NAV` com 3 grupos: **OPERAÇÃO** (Dashboard, Agenda, Pacientes, Prontuário), **GESTÃO** (Repasses, Profissionais, Salas & Recursos), **AJUSTES** (Configurações)

### 3.2 `NavLink` — `nav-link.tsx`

- [ ] Client Component com `usePathname()` para detectar rota ativa
- [ ] Estado ativo: `bg-primary-50`, `text-primary-800`, `font-semibold`
- [ ] Barrinha lateral `-left-3` com `bg-primary-600` quando ativo
- [ ] Badge de contagem opcional (rosé quando ativo, neutro quando inativo)

### 3.3 `Sidebar` — `sidebar.tsx`

- [ ] `aside` com largura fixa 240px (`w-60`), fundo `bg-neutral-100`
- [ ] Logo Luxclin no topo (ícone "L" rosé + nome + sub-nome da clínica)
- [ ] Renderizar `NAV` via `NavGroup` → `NavLink` com separação visual entre grupos
- [ ] Rodapé com `LuxAvatar` + nome/role do usuário + botão de logout (`LogOut`)
- [ ] Aceitar props `counts` e `user`

### 3.4 `TopBar` — `topbar.tsx`

- [ ] Client Component com altura 56px (`py-3`), fundo branco, borda inferior
- [ ] Campo de busca com ícone `Search` (max-w 440px)
- [ ] Botões ghost: `HelpCircle` e `Bell`
- [ ] Separador vertical + `LuxAvatar` do usuário

### 3.5 Layout `(private)` — `app/(private)/layout.tsx`

- [ ] Adaptar para usar `Sidebar` + `TopBar` + `<main>` scrollable
- [ ] Estrutura: `flex h-screen overflow-hidden` → `Sidebar` fixo + coluna direita com `TopBar` + `main flex-1 overflow-auto p-6 px-7`
- [ ] Fundo geral `bg-neutral-50`

### 3.6 Validação da Fase 3

- [ ] Acessar `/dashboard` e confirmar Sidebar 240px à esquerda com fundo `#EFEDE9`
- [ ] Confirmar TopBar branca com 56px no topo
- [ ] Confirmar `main` com fundo `#F8F7F5` e conteúdo scrollable
- [ ] Clicar em itens da nav e confirmar estado ativo (fundo rosé + barrinha)

---

## Fase 4 — Drawers de Formulário (`04_drawers.md`)

> Componentes em `src/shared/ui/components/` e schemas em `src/features/*/schemas/`.

### 4.1 `LuxDrawer` — `lux-drawer.tsx`

- [ ] Wrapper do shadcn `Sheet` com `side="right"`
- [ ] Largura `w-[30vw] min-w-[340px] max-w-[600px]`
- [ ] Estrutura: `SheetHeader` (título + subtítulo) + conteúdo scrollable + `SheetFooter` opcional
- [ ] Adicionar CSS customizado de animação: `280ms` com `ease-drawer`

### 4.2 Schemas Zod

- [ ] Criar `features/appointments/schemas/index.ts` com `novoAgendamentoSchema` (pacienteId, procedimentoId, data, horario, profissionalId, salaId?, observacoes?)
- [ ] Criar `features/patients/schemas/index.ts` com `novoPacienteSchema` (nome, cpf com regex, nascimento, telefone com regex, genero?, email?, origem?, observacoes?)
- [ ] Exportar tipos inferidos: `NovoAgendamento` e `NovoPaciente`

### 4.3 `NovoAgendamentoDrawer`

- [ ] Usar `useForm` + `zodResolver(novoAgendamentoSchema)`
- [ ] Campos: paciente (Input busca), procedimento (Select), data + horário (grid 2 cols), profissional (Select), sala (Select com "Atribuir automaticamente"), observações (Textarea)
- [ ] Info banner azul sobre SMS de confirmação
- [ ] Footer: "Cancelar" (ghost) + "Confirmar agendamento" (primary com ícone `CalendarPlus`)
- [ ] Submit fecha drawer + dispara `toast.success`

### 4.4 `NovoPacienteDrawer`

- [ ] Usar `useForm` + `zodResolver(novoPacienteSchema)`
- [ ] Campos: nome completo, CPF + data nascimento (grid 2 cols), telefone + gênero (grid 2 cols), email (com ícone `Mail`), origem (Select), observações (Textarea)
- [ ] Footer: "Cancelar" (ghost) + "Cadastrar paciente" (primary com ícone `UserPlus`)
- [ ] Submit fecha drawer + dispara `toast.success`

### 4.5 Configurar Toaster (sonner)

- [ ] Importar `Toaster` de `@/shared/ui/primitives/sonner` em `app/layout.tsx`
- [ ] Configurar `<Toaster richColors position="bottom-right" />`

### 4.6 Validação da Fase 4

- [ ] Drawer abre da direita ocupando ~30% da viewport (mín 340px, máx 600px)
- [ ] `Esc` fecha o drawer
- [ ] Clique no backdrop fecha o drawer
- [ ] Submit com campos vazios exibe erros nas labels obrigatórias
- [ ] CPF inválido (ex: "123") exibe erro "CPF inválido"
- [ ] Telefone inválido exibe mensagem de erro
- [ ] Submit válido fecha drawer + dispara toast de sucesso verde

---

## Critérios de Aceite Globais

- [ ] Botão primary: fundo `#A83A52`, texto branco, raio 8px, fonte Plus Jakarta Sans
- [ ] Todos os tokens do `@theme` disponíveis como classes Tailwind (ex: `bg-primary-600`, `text-neutral-800`)
- [ ] Sidebar 240px, fundo `#EFEDE9`, item ativo com badge rosé + barrinha lateral
- [ ] TopBar 56px, fundo branco, campo de busca funcional
- [ ] `app/(private)/layout.tsx` compõe corretamente Sidebar + TopBar + main scrollable
- [ ] Drawer abre da direita ~30vw (mín 340px, máx 600px), Esc e backdrop fecham
- [ ] Formulário Novo Agendamento valida campos obrigatórios com mensagens inline
- [ ] Formulário Novo Paciente valida CPF (regex) e telefone com erros inline
- [ ] Submit válido: fecha drawer + toast de sucesso
- [ ] Todos os 8 primitivos renderizam corretamente e sem erro de TypeScript
- [ ] Nenhum componente ultrapassa 220 linhas (regra FSD do projeto)
- [ ] Nenhuma importação cross-feature ou de camada superior para inferior

---

## Notas de Implementação

- Os drawers usam `console.log` como placeholder; mutations TanStack Query (`useMutation`) serão adicionadas nas tasks de cada tela
- Adaptar caminhos de import do handoff (`@/components/ui/`) para a estrutura FSD do projeto (`@/shared/ui/primitives/`)
- O layout atual em `app/(private)/layout.tsx` já existe — adaptar em vez de recriar do zero
- Verificar se `cn()` e `formatBRL/formatDate/initials` já existem em `src/shared/lib/` antes de recriar

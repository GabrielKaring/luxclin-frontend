# LuxClin Frontend

Next.js 15 SaaS platform for clinic management. Uses the App Router with a BFF (Backend for Frontend) proxy pattern — all API calls go through `/api/proxy/[...path]`, which injects the session token server-side.

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19
- **Language**: TypeScript (strict)
- **Styling**: Tailwind CSS v4
- **UI primitives**: Radix UI via shadcn/ui convention (`src/shared/ui/primitives/`)
- **Data fetching**: TanStack Query v5
- **Forms**: React Hook Form + Zod
- **State**: Zustand (`src/shared/stores/`)
- **Auth**: Laravel Passport tokens em cookies httpOnly (`access_token`/`refresh_token`), com refresh transparente no middleware e no cliente `api()`

## Commands

```bash
npm run dev       # start dev server on :3000
npm run build     # production build
npm run lint      # eslint
npm run typecheck # tsc --noEmit
npm run test:e2e       # Playwright E2E contra o next dev — para iterar em poucos specs
npm run test:e2e:prod  # E2E contra o build de produção — para veredito de suíte inteira
```

O E2E não precisa de backend: o `webServer` do Playwright sobe o stub
(`tests/e2e/stub/`) e inicia o Next com `NEXT_PUBLIC_API_URL` apontando para ele.
Se a :3000 já estiver ocupada por outro projeto, rode em outra porta —
`E2E_PORT=3001 npm run test:e2e` — senão o `reuseExistingServer` reaproveita o
servidor errado. `STUB_PORT` muda a porta do stub (padrão 8788).

Para fechar o gate use o `test:e2e:prod`: a instabilidade em paralelo vem do `next dev`
compilando sob demanda, então serializar com `--workers=1` trata o sintoma errado.
Detalhes em `docs/arquitetura/07-testes-e2e.md`.

## Architecture — Feature-Sliced Design (FSD)

This project follows FSD. **Every new file must respect layer boundaries.** Higher layers can import from lower ones; lower layers must never import from higher ones.

```
src/
├── app/               # Next.js App Router pages & API routes (top layer)
│   ├── (private)/     # Protected routes — each folder maps to a feature
│   ├── (public)/      # Unauthenticated routes
│   └── api/           # Route handlers (proxy BFF, auth)
├── features/          # Feature slices (one folder per domain)
│   └── <feature>/
│       ├── components/   # UI components for this feature
│       ├── hooks/        # TanStack Query hooks (data fetching + mutations)
│       ├── actions/      # Server actions (if needed)
│       └── schemas/      # Zod schemas for this feature
└── shared/            # Bottom layer — no imports from features or app
    ├── api/           # HTTP client (api() with auto token refresh)
    ├── hooks/         # Query hooks promoted from a slice on their second consumer
    ├── lib/           # Utilities (session, cn()); one folder per domain when promoted
    │                  # from a slice (financial/, appointments/)
    ├── providers/     # React context providers
    ├── stores/        # Zustand stores
    ├── types/         # Global TypeScript types
    └── ui/
        ├── components/   # Shared reusable components (ThemeToggle, etc.)
        ├── layout/       # App-wide layout shells
        └── primitives/   # shadcn/ui base components (button, input, card…)
```

### FSD Rules (mandatory)

- `app` may import from `features` and `shared`
- `features/<slice>` may import from `shared` only — never from other feature slices
- `shared` must not import from `features` or `app`
- Do not create cross-feature imports; extract shared logic to `shared/` instead
- Feature components should have a maximum of 220 lines of code.
- The `Readonly<>` rule for props (under **Other conventions**) is not exclusive to `shared/ui`: it applies to
  every React component in the project, feature slices included.

## Naming Conventions (mandatory)

**All file and folder names must be in English.** No Portuguese names anywhere in the codebase.

| Artifact | Convention | Example |
|---|---|---|
| React components | PascalCase | `UsersTable.tsx`, `UserModal.tsx` |
| Hooks | camelCase with `use` prefix | `useUsers.ts`, `useAppointments.ts` |
| Schemas | `index.ts` inside `schemas/` | `features/users/schemas/index.ts` |
| Utility functions | camelCase | `formatCurrency.ts` |
| Type files | camelCase | `user.ts`, `appointment.ts` |
| Stores | kebab-case with `-store` suffix | `ui-store.ts` |
| Folders | kebab-case | `features/appointments/`, `shared/ui/` |

## API Calls — BFF Proxy Pattern

All authenticated API calls must go through the internal proxy:
Nunca usar fetch
```ts
// Always use the api() client from shared/api — it handles 401/token refresh
import { api } from "@/shared/api";

const response = await api("/api/proxy/api/v1/some-resource");
```

The proxy at `/api/proxy/[...path]` reads the httpOnly `access_token` cookie and injects `Authorization: Bearer <token>` before forwarding to the backend at `NEXT_PUBLIC_API_URL`.

Never call the backend URL directly from the client.

## Data Fetching Patterns

- All queries and mutations live in `features/<feature>/hooks/`. When a second feature needs the same
  endpoint, move the hook to `shared/hooks/` instead of importing across slices — cross-feature imports
  are forbidden. Promote on the second consumer, never in anticipation: a hook in the slice has an owner,
  and in `shared/` it becomes public contract for the whole project. `shared/hooks/` already holds the
  first promotions: `useFinancialSummary`, `useRevenueDaily` and `useAgenda`, shared by the financial and
  agenda screens and by the clinic dashboard. A promoted hook takes an optional `staleTime`, spread in
  only when defined — a literal `staleTime: undefined` would overwrite the provider default instead of
  falling back to it. What the hook needed (its error classes and normalizers) went to
  `shared/lib/<domain>/`, since `shared` cannot import from `features`
- Map API errors by `code`, never by the backend message. Exception: when the backend reuses one `code`
  for distinct reasons, `details` is what disambiguates — use `parseApiError` from `shared/api`
  (`useCloseCommissionsPeriod` is the precedent)
- Use TanStack Query (`useQuery`, `useMutation`) — no raw fetches in components
- Invalidate by query key on mutation success: `queryClient.invalidateQueries({ queryKey: ["resource"] })`
- Query keys follow `["resource", ...filters]` convention

## Forms

- All forms use React Hook Form + Zod via `@hookform/resolvers/zod`
- Zod schemas live in `features/<feature>/schemas/index.ts`
- Export inferred types alongside schemas: `export type CreateUserSchema = z.infer<typeof createUserSchema>`

## Auth & Session

- Session = two **httpOnly cookies** (`access_token`/`refresh_token`, options in `src/shared/lib/session.ts`) holding the Laravel Passport tokens — never readable by browser JavaScript, never in localStorage
- Login is a server action (`src/features/auth/actions/index.ts`): calls `POST /api/v1/auth/login` on the backend and sets the cookies server-side
- Middleware (`src/middleware.ts` → `proxy()` in `src/shared/lib/proxy.ts`) protects the private route prefixes, refreshes an expired access token via `POST /api/v1/auth/refresh` when possible, and redirects to `/login` otherwise
- The `api()` client (`src/shared/api/client.ts`) handles 401s transparently: single-flight refresh via `POST /api/auth/refresh-token`, then retries the original request once
- **Any module that reads the session or a server-only API must open with `import "server-only";`** — anything
  touching `next/headers`, `next/server`, `node:*` or `serverApi`. Without it an accidental import from a client
  component fails deep in the bundler; with it the error names the offending file. Current set: `client-ip.ts`,
  `proxy.ts`, `auth-tokens.ts`, `get-session.ts`, `get-current-user.ts`, `require-session.ts` and
  `shared/api/server.ts`. This is why `@/shared/api` does not re-export `serverApi` — Server Components import
  it from `@/shared/api/server`

## UI Components

Always import from the barrel `@/shared/ui` — never directly from `@/shared/ui/primitives/*`.
The ESLint rule `no-restricted-imports` enforces this; only files inside `src/shared/ui/` are exempt,
since the design system itself composes the primitives.

**Exception — chart primitives live in `@/shared/ui/charts`**, a second entry point. They are not
re-exported by `@/shared/ui` on purpose: `recharts` pulls in redux, immer and d3 as runtime
dependencies, and a static import from the main barrel put ~158 KB of chart library in the First
Load JS of every screen, including `/login`. Import charts from `@/shared/ui/charts`; the rule
against reaching into `primitives/*` still holds.

That entry point is also where a **chart shared by more than one screen** lives, even when it fetches
its own data — `DailyRevenueChart` is the precedent, used by the financial screen and by the clinic
dashboard. It is deliberately **not** re-exported by `charts/index.ts`: consumers load it with
`dynamic(() => import("@/shared/ui/charts/DailyRevenueChart"))`, so `recharts` stays in that chunk.
Everything that pulls `recharts` lives behind this one folder, which is what keeps the bundle policy
enforceable — a file here is understood to be outside the barrel, while the same file in
`ui/components/` would invite someone to "fix" it by exporting it.

### shadcn/ui base primitives

| Import | Description |
|---|---|
| `Button` | Primary action button — variant `default` renders with `#A83A52` (Rose Quartz) |
| `Card`, `CardHeader`, `CardContent`, `CardFooter`, `CardTitle`, `CardDescription` | Container card |
| `Input` | Text input |
| `Label` | Form label |
| `Separator` | Horizontal/vertical divider |
| `Avatar`, `AvatarImage`, `AvatarFallback` | Radix avatar |
| `Sheet`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription` | Slide-over panel |
| `Select`, `SelectTrigger`, `SelectContent`, `SelectItem`, `SelectValue`, `SelectLabel` | Radix select dropdown |
| `Textarea` | Multi-line text input |

### Luxclin Design System primitives

Use these instead of building ad-hoc components. They enforce the visual language do Design System Luxclin.

| Import | Description |
|---|---|
| `LuxBadge` | Semantic badge — variants: `primary`, `success`, `warning`, `danger`, `info`, `neutral`. Supports `dot` prop. |
| `LuxStatusBadge` | Maps `AppointmentStatus` (`confirmed`, `pending`, `cancelled`, `done`, `inprogress`) to `LuxBadge` |
| `LuxStatCard` | KPI card with `label`, `value`, optional `delta` (directional arrow) and `sub` label |
| `LuxPageHeader` | Page heading: `title`, optional `subtitle`, and `actions` slot (right-aligned) |
| `LuxAppointmentCard` | Appointment row card with left-border color by status, patient/service/professional/room |
| `LuxConflictBanner` | Warning banner for resource conflicts — `onResolve` and `onDismiss` callbacks |
| `LuxEmptyState` | Centered empty state with icon, title, message and action slot |
| `LuxAvatar` | Avatar with initials fallback — sizes: `sm`, `md`, `lg`, `xl`. Use `AVATAR_COLORS` for consistent list coloring |
| `LuxDrawer` | Right-side drawer (30vw, min 340px, max 600px) wrapping shadcn Sheet — use for all form drawers |

### Chart primitives (`@/shared/ui/charts`)

| Import | Description |
|---|---|
| `LuxChartContainer` | Wraps recharts `ResponsiveContainer`; each key of `config` becomes the CSS var `--chart-<key>`, so series colors come from Design System tokens (`fill="var(--chart-revenue)"`). Declare `config` outside the render. The consumer sets the height via `className`. |
| `LuxChartTooltip` / `LuxChartTooltipContent` | recharts `Tooltip` plus the DS-styled content. Pass `formatValue` for currency and `labelFormatter` for the axis label. |
| `CHART_COLORS` | Categorical sequence for series. Its last tone is `CHART_NEUTRAL`. |
| `CHART_NEUTRAL` | Tone with no semantic weight, for `"others"`-style groupings — so an aggregate doesn't compete with a real category. Reference it by name; don't reach for the last slot of `CHART_COLORS`. |

### Design tokens (Tailwind v4 `@theme`)

Defined in `src/app/globals.css`. Use these Tailwind classes directly — do not hardcode hex values.

```
Primary (Rose Quartz): bg-primary-{50,100,200,400,600,800,900}  → main: #A83A52
Neutral (Warm Slate):  bg-neutral-{50,100,200,400,600,800,900}
Accent (Sage):         bg-accent-{50,100,200,400,600,800,900}
Semantic:              bg-success-bg/fg/border  bg-warning-bg/fg/border
                       bg-danger-bg/fg/border   bg-info-bg/fg/border
Typography:            .text-display  .text-h1  .text-h2  .text-h3
                       .text-body-sm  .text-caption  .lux-num
```

**`bg-accent` sem degrau não é a família Sage.** As escalas acima convivem com os aliases que os
componentes shadcn consomem (`bg-background`, `bg-muted`, `bg-accent`, `border-input`…), e `accent`
ali é o que o shadcn chama de superfície discreta de realce: o hover de `Button variant="ghost"` e
`outline`, e o item focado do `Select`. Ele vale `neutral-100`, não o Sage. Para a cor de marca use
sempre o degrau explícito (`bg-accent-600`, `text-accent-800`).

As classes de `@layer components` perdem para qualquer utilitário no mesmo `className`, porque camada
posterior vence independentemente de especificidade. Na escala tipográfica só `.text-h3` e
`.text-caption` declaram `color`, e nas duas `className="text-caption text-neutral-400"` ignora a cor
do token. Escrever a classe da escala e deixar o utilitário do lado é como o valor errado sobrevive a
uma troca de token.

### AppShell layout components

These live in `shared/ui/layout/AppLayout/` and are exported via `@/shared/ui`.

| Import | Description |
|---|---|
| `AppLayout` | Composes `Sidebar + TopBar + main` — use in `app/(private)/layout.tsx` |
| `Sidebar` | 240px left nav with logo, nav groups and user footer. Props: `counts`, `user`, `onLogout` |
| `TopBar` | 56px top bar with search, HelpCircle, Bell, user avatar. Props: `user` |
| `NavLink` | Active-aware nav link with `bg-primary-50` highlight and left-bar indicator |

Navigation groups are defined in `shared/ui/layout/AppLayout/nav-config.ts` (`NAV` constant).

### Feature form drawers

| Import | Feature | Description |
|---|---|---|
| `NewAppointmentDrawer` | `features/appointments/components/` | Appointment creation form with RHF + Zod |
| `NovoPacienteDrawer` | `features/patients/components/` | Patient creation form with CPF/phone validation |

### Hydration gate

Um `<form>` sem `action` submete **nativamente** enquanto o React não ligou o `onSubmit`: o navegador
navega para a própria URL por GET e serializa os campos na query string. Numa tela de senha isso põe a
credencial na barra de endereço, no histórico e no log de acesso. Todo formulário que **existe no HTML
do servidor** leva duas barreiras: `method="post"` no `<form>`, e o submit `disabled` até hidratar via
`useHydrated` de `@/shared/hooks/useHydrated` — o botão desabilitado também bloqueia o Enter, porque a
submissão implícita não dispara em botão default desabilitado.

O critério é **estar no HTML do servidor**, não ser um formulário. Tudo que depende de dado de query
está ausente do SSR e **dispensa** o gate: é por isso que o "Novo Cliente" do cabeçalho de `ClientsPage`
é gateado e o do `LuxEmptyState`, no mesmo arquivo, não. Formulário dentro de `Dialog.Portal` dispensa — o portal
do Radix renderiza `null` no servidor. E formulário com `action={serverAction}` **não pode** ser gateado:
ele funciona sem JavaScript de propósito, e travá-lo quebraria o logout na tela `session-unavailable`.

Botão de ação imediata que existe no SSR (exportar, abrir drawer) leva só o `disabled={!hydrated}`: sem
ele o clique é aceito e engolido em silêncio. O preço é um botão desabilitado e **sem explicação** até
hidratar — em conexão lenta o usuário vê um controle morto e mudo, e trocar isso por um estado visual
próprio é decisão de produto, não da regra.

O critério acima depende de o projeto **não** usar `HydrationBoundary` nem `prefetchQuery`. Se um dia
entrar prefetch de query, o dado passa a existir no HTML do servidor e a regra muda junto: aí o gate
volta a ser necessário nos controles que hoje dispensam.

### Other conventions

- For icons use `lucide-react`
- Toasts via `sonner` — `toast.success()` / `toast.error()`
- Theme (light/dark) via `next-themes`; toggle is in `shared/ui/components/ThemeToggle/`
- If a component can be used like a primitive, consider build like a primitive
- **Component props are always destructured as `Readonly<>`** — `}: Readonly<LuxStatCardProps>) {`, and
  `}: Readonly<{ appointments: Appointment[] }>) {` when the type is inline. Props are the parent's data,
  never the child's to write: the annotation makes an accidental `props.items.push(...)` a compile error
  instead of a mutation the parent never sees. It is the project's dominant shape (110 of 116 components)
  and Sonar flags every exception
- Always remove console.log before commits
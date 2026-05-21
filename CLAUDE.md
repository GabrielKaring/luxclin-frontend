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
- **Auth**: better-auth + iron-session (AES-256 encrypted cookie)

## Commands

```bash
npm run dev      # start dev server on :3000
npm run build    # production build
npm run lint     # eslint
```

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
    ├── config/        # Auth config (better-auth)
    ├── lib/           # Utilities (session, cn())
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

The proxy at `/api/proxy/[...path]` reads the iron-session cookie and injects `Authorization: Bearer <token>` before forwarding to the backend at `NEXT_PUBLIC_API_URL`.

Never call the backend URL directly from the client.

## Data Fetching Patterns

- All queries and mutations live in `features/<feature>/hooks/`
- Use TanStack Query (`useQuery`, `useMutation`) — no raw fetches in components
- Invalidate by query key on mutation success: `queryClient.invalidateQueries({ queryKey: ["resource"] })`
- Query keys follow `["resource", ...filters]` convention

## Forms

- All forms use React Hook Form + Zod via `@hookform/resolvers/zod`
- Zod schemas live in `features/<feature>/schemas/index.ts`
- Export inferred types alongside schemas: `export type CreateUserSchema = z.infer<typeof createUserSchema>`

## Auth & Session

- Session is an AES-256 encrypted iron-session cookie (`src/shared/lib/session.ts`)
- Middleware (`src/middleware.ts`) protects all `/(private)` routes
- better-auth handles OAuth/email flows; tokens are stored in the session, not localStorage

## UI Components

- Use primitives from `shared/ui/primitives/` (button, card, input, label, separator)
- For icons use `lucide-react`
- Toasts via `sonner`
- Theme (light/dark) via `next-themes`; toggle is in `shared/ui/components/ThemeToggle/`

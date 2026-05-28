src/app/layout.tsx
Comment on lines 1 to 5
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/shared/providers";
import { Toaster } from "sonner";
import "./globals.css";
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
RootLayout is rendering a second Sonner <Toaster />, but Providers already renders one (src/shared/providers/index.tsx). This will mount two toasters and can result in duplicated/conflicting notifications. Keep a single Toaster (either here or in Providers).

Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/layout.tsx
Comment on lines +36 to 39
      <body className="antialiased">
        <Providers>{children}</Providers>
        <Toaster richColors position="bottom-right" />
      </body>
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
RootLayout mounts <Toaster /> even though a Toaster is already mounted inside Providers, which will cause duplicate toast containers. Remove this one (or remove the one in Providers) so only a single Toaster exists.

Suggested changeset 1 (1)
src/app/layout.tsx
Original file line number	Diff line number	Diff line change
     >
       <body className="antialiased">
         <Providers>{children}</Providers>
         <Toaster richColors position="bottom-right" />
       </body>
     </html>
   );
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/globals.css
Comment on lines +69 to +71
  /* ===== Tipografia ===== */
  --font-sans: var(--font-sans), system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace;
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
High
The @theme font tokens are self-referential (--font-sans: var(--font-sans) / --font-mono: var(--font-mono)), which creates a CSS custom-property cycle and makes the variables compute as invalid. Avoid redefining these variables; rely on the next/font-provided vars (set on <html> in RootLayout) instead.

Suggested changeset 1 (1)
src/app/globals.css
Original file line number	Diff line number	Diff line change
   --color-ring:                  #D4687E;
   /* ===== Tipografia ===== */
   --font-sans: var(--font-sans), system-ui, -apple-system, "Segoe UI", sans-serif;
   --font-mono: var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace;
   /* next/font defines --font-sans / --font-mono on <html> via RootLayout className */
   /* ===== Radius ===== */
   --radius-sm: 6px;
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/globals.css
Comment on lines 95 to 102
  body {
    background-color: hsl(var(--background));
    color: hsl(var(--foreground));
    font-family: var(--font-sans), sans-serif;
    font-family: var(--font-sans);
    color: var(--color-neutral-800);
    background: #fff;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    font-feature-settings: "cv11", "ss01";
  }
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
body is hardcoding foreground/background (var(--color-neutral-800) / #fff) even though semantic tokens (--color-foreground / --color-background) are defined above. Using the semantic tokens keeps shadcn primitives consistent and makes it possible to support dark mode by overriding just the semantic vars.

Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/shared/ui/layout/AppLayout/TopBar.tsx
Comment on lines +29 to +31
        <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
          <HelpCircle className="size-4" />
        </button>
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
Icon-only buttons need an accessible name and should explicitly be type="button" to avoid accidental form submission when rendered inside a <form>.

Suggested changeset 1 (1)
src/shared/ui/layout/AppLayout/TopBar.tsx
Original file line number	Diff line number	Diff line change
       </div>
       <div className="ml-auto flex items-center gap-1">
         <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
         <button
           type="button"
           aria-label="Ajuda"
           className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors"
         >
           <HelpCircle className="size-4" />
         </button>
         <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/shared/ui/layout/AppLayout/TopBar.tsx
Comment on lines +32 to +34
        <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
          <Bell className="size-4" />
        </button>
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
Icon-only buttons need an accessible name and should explicitly be type="button" to avoid accidental form submission when rendered inside a <form>.

Suggested changeset 1 (1)
src/shared/ui/layout/AppLayout/TopBar.tsx
Original file line number	Diff line number	Diff line change
         <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
           <HelpCircle className="size-4" />
         </button>
         <button className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors">
         <button
           type="button"
           aria-label="Notificações"
           className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors"
         >
           <Bell className="size-4" />
         </button>
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/(private)/layout.tsx
Comment on lines +1 to 4
import { AppLayout } from "@/shared/ui/layout/AppLayout";

export default async function PrivateLayout({
  children,
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Low
This file can import AppLayout from the public barrel (@/shared/ui) to follow the documented convention, and it doesn't need to be async since nothing is awaited.

Suggested changeset 1 (1)
src/app/(private)/layout.tsx
Original file line number	Diff line number	Diff line change
 import { AppLayout } from "@/shared/ui/layout/AppLayout";
 import { AppLayout } from "@/shared/ui";
 export default async function PrivateLayout({
 export default function PrivateLayout({
   children,
 }: {
   children: React.ReactNode;
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/app/(private)/layout.tsx
Comment on lines +9 to +11
    <AppLayout
      user={{ name: "Gabriel Karing", role: "Administrador" }}
    >
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
PrivateLayout is passing a hardcoded user (Gabriel Karing). This will leak into production builds unless replaced, and prevents the layout from reflecting the authenticated session. Prefer deriving user from the existing auth/session source and passing real data (or leaving it undefined until wired).

Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Comment on lines +90 to +92
          <SelectContent>
            <SelectItem value="placeholder">Nenhum procedimento cadastrado</SelectItem>
          </SelectContent>
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
The placeholder SelectItem uses a non-empty value ("placeholder"), so it satisfies novoAgendamentoSchema.procedimentoId (min(1)) and allows submitting an invalid ID. Use an empty value + disabled (or render a non-selectable empty-state) so validation prevents submission.

Suggested changeset 1 (1)
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Original file line number	Diff line number	Diff line change
             <SelectValue placeholder="Selecione o procedimento" />
           </SelectTrigger>
           <SelectContent>
             <SelectItem value="placeholder">Nenhum procedimento cadastrado</SelectItem>
             <SelectItem value="" disabled>
               Nenhum procedimento cadastrado
             </SelectItem>
           </SelectContent>
         </Select>
         {errors.procedimentoId && (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Comment on lines +124 to +126
          <SelectContent>
            <SelectItem value="placeholder">Nenhum profissional cadastrado</SelectItem>
          </SelectContent>
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
The placeholder SelectItem uses a non-empty value ("placeholder"), so it satisfies novoAgendamentoSchema.profissionalId (min(1)) and allows submitting an invalid ID. Use an empty value + disabled (or render a non-selectable empty-state) so validation prevents submission.

Suggested changeset 1 (1)
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Original file line number	Diff line number	Diff line change
             <SelectValue placeholder="Selecione o profissional" />
           </SelectTrigger>
           <SelectContent>
             <SelectItem value="placeholder">Nenhum profissional cadastrado</SelectItem>
             <SelectItem value="" disabled>
               Nenhum profissional cadastrado
             </SelectItem>
           </SelectContent>
         </Select>
         {errors.profissionalId && (
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Comment on lines +37 to +42
  function onSubmit(data: NovoAgendamento) {
    console.log("Novo agendamento:", data);
    toast.success("Agendamento confirmado com sucesso!");
    reset();
    onOpenChange(false);
  }
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
console.log in form submission handlers can leak PII to the browser console (patient/appointment data) and adds noise in production. Prefer removing it (or gating behind a dev-only flag) once the UI is wired to the real create action.

Suggested changeset 1 (1)
src/features/appointments/components/NovoAgendamentoDrawer.tsx
Original file line number	Diff line number	Diff line change
   });
   function onSubmit(data: NovoAgendamento) {
     console.log("Novo agendamento:", data);
     toast.success("Agendamento confirmado com sucesso!");
     reset();
     onOpenChange(false);
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
src/features/patients/components/NovoPacienteDrawer.tsx
Comment on lines +37 to +42
  function onSubmit(data: NovoPaciente) {
    console.log("Novo paciente:", data);
    toast.success("Paciente cadastrado com sucesso!");
    reset();
    onOpenChange(false);
  }
Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
console.log in form submission handlers can leak PII to the browser console (patient data) and adds noise in production. Prefer removing it (or gating behind a dev-only flag) once the UI is wired to the real create action.

Suggested changeset 1 (1)
src/features/patients/components/NovoPacienteDrawer.tsx
Original file line number	Diff line number	Diff line change
   });
   function onSubmit(data: NovoPaciente) {
     console.log("Novo paciente:", data);
     toast.success("Paciente cadastrado com sucesso!");
     reset();
     onOpenChange(false);
Copilot uses AI. Check for mistakes.
@GabrielKaring	Reply...
CLAUDE.md
Comment on lines +127 to +130
### Luxclin Design System primitives

Use these instead of building ad-hoc components. They enforce the visual language defined in `docs/SPEC_design-system-base.md`.

Copilot commented 3 hours ago
Copilot
Copilot
AI
3 hours ago
Medium
This references docs/SPEC_design-system-base.md, but there is no docs/ directory in the repo checkout, and this PR also adds /docs to .gitignore. Either add/commit the referenced spec file (and don't ignore docs/), or update the reference to an existing location so contributors aren't sent to a dead link.
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { AppLayout, Button, LuxAccessDenied, LuxProfileUnavailable } from "@/shared/ui";
import { signOutAction } from "@/features/auth/actions";
import { requireSession } from "@/shared/lib/require-session";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

function FallbackShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <span className="text-h3 font-semibold text-primary-600">Luxclin</span>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="sm">
              <LogOut className="size-4" />
              Sair
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8">{children}</div>
    </div>
  );
}

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <FallbackShell>
        <LuxAccessDenied
          title="Não conseguimos confirmar seu acesso"
          message="Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões. Tente novamente em alguns instantes ou fale com quem administra a clínica."
        />
      </FallbackShell>
    );
  }

  if (result.status === "unavailable") {
    return (
      <FallbackShell>
        <LuxProfileUnavailable />
      </FallbackShell>
    );
  }

  const { user } = result;
  const roles = user.roles;

  if (roles.includes("client")) {
    redirect("/portal");
  }

  return (
    <AppLayout
      user={{ name: user.name, role: ROLE_LABELS[roles[0] as UserRole] ?? roles[0] ?? "" }}
      roles={roles}
      features={{ usesCommission: user.usesCommission }}
      onLogout={signOutAction}
    >
      {children}
    </AppLayout>
  );
}

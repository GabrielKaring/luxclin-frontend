import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { requireSession } from "@/shared/lib/require-session";
import { signOutAction } from "@/features/auth/actions";
import { Button, LuxAccessDenied, LuxProfileUnavailable } from "@/shared/ui";

function PortalShell({
  userName,
  showNav,
  children,
}: Readonly<{ userName?: string; showNav?: boolean; children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/portal" className="flex items-center gap-2 text-primary-600">
            <ShieldCheck className="size-5" />
            <span className="text-h3 font-semibold">Portal do cliente</span>
          </Link>
          <div className="flex items-center gap-4">
            {userName && (
              <span className="text-body-sm text-neutral-600">{userName}</span>
            )}
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOut className="size-4" />
                Sair
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8">
        {showNav && (
          <nav className="mb-6">
            <Link
              href="/portal/privacy"
              className="text-body-sm font-medium text-primary-600 hover:underline"
            >
              Privacidade / Meus dados
            </Link>
          </nav>
        )}
        <main>{children}</main>
      </div>
    </div>
  );
}

export default async function ClientPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <PortalShell>
        <LuxAccessDenied
          title="Não conseguimos confirmar seu acesso"
          message="Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões. Tente novamente em alguns instantes ou fale com a clínica."
        />
      </PortalShell>
    );
  }

  if (result.status === "unavailable") {
    return (
      <PortalShell>
        <LuxProfileUnavailable />
      </PortalShell>
    );
  }

  if (!result.user.roles.includes("client")) {
    redirect("/dashboard");
  }

  return (
    <PortalShell userName={result.user.name} showNav>
      {children}
    </PortalShell>
  );
}

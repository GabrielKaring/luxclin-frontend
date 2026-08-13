import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { signOutAction } from "@/features/auth/actions";
import { LuxProfileUnavailable } from "@/shared/ui";

function PortalShell({
  userName,
  children,
}: Readonly<{ userName?: string; children: React.ReactNode }>) {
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
              <button
                type="submit"
                className="text-body-sm text-neutral-600 hover:text-primary-600"
              >
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8">
        <nav className="mb-6">
          <Link
            href="/portal/privacy"
            className="text-body-sm font-medium text-primary-600 hover:underline"
          >
            Privacidade / Meus dados
          </Link>
        </nav>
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
  const result = await getCurrentUserResult();

  if (result.status === "unavailable") {
    return (
      <PortalShell>
        <LuxProfileUnavailable />
      </PortalShell>
    );
  }

  if (result.status !== "ok" || !result.user.roles.includes("client")) {
    redirect("/dashboard");
  }

  return <PortalShell userName={result.user.name}>{children}</PortalShell>;
}

import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { AppLayout, Button, LuxProfileUnavailable } from "@/shared/ui";
import { signOutAction } from "@/features/auth/actions";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

export default async function PrivateLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const result = await getCurrentUserResult();

  if (result.status === "unavailable") {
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

        <div className="mx-auto max-w-3xl px-4 py-8">
          <LuxProfileUnavailable />
        </div>
      </div>
    );
  }

  const user = result.status === "ok" ? result.user : null;
  const roles = user?.roles ?? [];
  const layoutUser = user
    ? { name: user.name, role: ROLE_LABELS[roles[0] as UserRole] ?? roles[0] ?? "" }
    : undefined;

  if (roles.includes("client")) {
    redirect("/portal");
  }

  return (
    <AppLayout
      user={layoutUser}
      roles={roles}
      features={{ usesCommission: user?.usesCommission ?? true }}
      onLogout={signOutAction}
    >
      {children}
    </AppLayout>
  );
}

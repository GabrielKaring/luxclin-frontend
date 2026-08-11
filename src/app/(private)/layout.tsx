import { redirect } from "next/navigation";
import { AppLayout } from "@/shared/ui";
import { signOutAction } from "@/features/auth/actions";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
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

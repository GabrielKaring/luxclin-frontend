import { redirect } from "next/navigation";
import { AppLayout } from "@/shared/ui";
import { serverApi } from "@/shared/api/server";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let layoutUser: { name: string; role: string } | undefined;
  let roles: string[] = [];

  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data } = await res.json();
      roles = data.roles ?? [];
      layoutUser = {
        name: data.name,
        role: ROLE_LABELS[roles[0] as UserRole] ?? roles[0] ?? "",
      };
    }
  } catch {
    // sessão inválida — o middleware redirecionará na próxima requisição protegida
  }

  if (roles.includes("client")) {
    redirect("/portal");
  }

  return (
    <AppLayout user={layoutUser}>
      {children}
    </AppLayout>
  );
}

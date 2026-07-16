import { AppLayout } from "@/shared/ui";
import { serverApi } from "@/shared/api/server";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let layoutUser: { name: string; role: string } | undefined;

  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data } = await res.json();
      layoutUser = {
        name: data.name,
        role: ROLE_LABELS[data.roles?.[0] as UserRole] ?? data.roles?.[0] ?? "",
      };
    }
  } catch {
    // sessão inválida — o middleware redirecionará na próxima requisição protegida
  }

  return (
    <AppLayout user={layoutUser}>
      {children}
    </AppLayout>
  );
}

import { AppLayout } from "@/shared/ui";
import { getSession } from "@/shared/lib/get-session";
import { ROLE_LABELS, type UserRole } from "@/shared/types/user";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  let layoutUser: { name: string; role: string } | undefined;

  if (session.accessToken) {
    try {
      const res = await fetch(`${API_URL}/api/v1/me`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
        cache: "no-store",
      });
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
  }

  return (
    <AppLayout user={layoutUser}>
      {children}
    </AppLayout>
  );
}

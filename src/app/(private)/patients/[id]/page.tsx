import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Cliente · LuxClin" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();

  return <ClientProfile clientId={id} canDeactivate={hasPrivilegedRole(user?.roles)} />;
}

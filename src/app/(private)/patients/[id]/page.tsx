import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { serverApi } from "@/shared/api/server";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Cliente · LuxClin" };

interface MeResponse {
  data: { roles?: string[] };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let canDeactivate = false;
  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data }: MeResponse = await res.json();
      canDeactivate = hasPrivilegedRole(data.roles);
    }
  } catch {
    //o middleware ja trata o redirecionamento 
  }

  return <ClientProfile clientId={id} canDeactivate={canDeactivate} />;
}

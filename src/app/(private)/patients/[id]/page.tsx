import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { serverApi } from "@/shared/api";

export const metadata = { title: "Cliente · LuxClin" };

const PRIVILEGED_ROLES = ["admin", "owner"];

interface MeResponse {
  data: { roles?: string[] };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // RN02 – apenas admin/owner podem inativar clientes.
  let canDeactivate = false;
  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data }: MeResponse = await res.json();
      canDeactivate = (data.roles ?? []).some((role) => PRIVILEGED_ROLES.includes(role));
    }
  } catch {
    // sessão inválida — o middleware tratará o redirecionamento
  }

  return <ClientProfile clientId={id} canDeactivate={canDeactivate} />;
}

import { CommissionsExtract } from "@/features/financial/components/CommissionsExtract";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { LuxPageHeader } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Comissões · LuxClin" };

export default async function Page() {
  const user = await getCurrentUser();

  return (
    <div>
      <LuxPageHeader
        title="Comissões"
        subtitle="Extrato das comissões geradas pelos atendimentos do período."
      />
      <CommissionsExtract showProfessional={hasPrivilegedRole(user?.roles)} />
    </div>
  );
}

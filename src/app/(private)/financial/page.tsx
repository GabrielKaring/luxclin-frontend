import { Percent } from "lucide-react";
import { CommissionsExtract } from "@/features/financial/components/CommissionsExtract";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { LuxEmptyState, LuxPageHeader } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Comissões · LuxClin" };

export default async function Page() {
  const user = await getCurrentUser();
  const usesCommission = user?.usesCommission ?? true;

  return (
    <div>
      <LuxPageHeader
        title="Comissões"
        subtitle={
          usesCommission ? "Extrato das comissões geradas pelos atendimentos do período." : undefined
        }
      />
      {usesCommission ? (
        <CommissionsExtract showProfessional={hasPrivilegedRole(user?.roles)} />
      ) : (
        <LuxEmptyState
          icon={<Percent className="size-6" />}
          title="Esta clínica não trabalha com comissão"
          message="Os atendimentos não geram comissão, por isso não há extrato para nenhum período."
        />
      )}
    </div>
  );
}

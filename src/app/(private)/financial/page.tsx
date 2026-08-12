import { Percent } from "lucide-react";
import { FinancialView } from "@/features/financial/components/FinancialView";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { LuxEmptyState, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Comissões · LuxClin" };

export default async function Page() {
  const result = await getCurrentUserResult();

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title="Comissões" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const user = result.status === "ok" ? result.user : null;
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
        <FinancialView isManager={hasPrivilegedRole(user?.roles)} />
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

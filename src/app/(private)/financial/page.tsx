import { FinancialView } from "@/features/financial/components/FinancialView";
import { getCurrentUserResult, type CurrentUserResult } from "@/shared/lib/get-current-user";
import { LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

function financialTitle(result: CurrentUserResult): string {
  if (result.status === "unavailable") return "Financeiro";

  return result.status === "ok" && !result.user.usesCommission ? "Financeiro" : "Comissões";
}

export async function generateMetadata() {
  return { title: `${financialTitle(await getCurrentUserResult())} · LuxClin` };
}

export default async function Page() {
  const result = await getCurrentUserResult();

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={financialTitle(result)} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const user = result.status === "ok" ? result.user : null;
  const usesCommission = user?.usesCommission ?? true;
  const isManager = hasPrivilegedRole(user?.roles);

  return (
    <div>
      <LuxPageHeader
        title={financialTitle(result)}
        subtitle={subtitle(usesCommission, isManager)}
      />
      <FinancialView isManager={isManager} usesCommission={usesCommission} />
    </div>
  );
}

function subtitle(usesCommission: boolean, isManager: boolean): string | undefined {
  if (usesCommission) return "Extrato das comissões geradas pelos atendimentos do período.";

  return isManager ? "Faturamento gerado pelos atendimentos concluídos do período." : undefined;
}

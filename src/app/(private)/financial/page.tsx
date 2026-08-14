import { FinancialView } from "@/features/financial/components/FinancialView";
import { getCurrentUserResult, type CurrentUserResult } from "@/shared/lib/get-current-user";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

function financialTitle(result: CurrentUserResult): string {
  if (result.status !== "ok") return "Financeiro";

  return result.user.usesCommission ? "Comissões" : "Financeiro";
}

export async function generateMetadata() {
  return { title: `${financialTitle(await getCurrentUserResult())} · LuxClin` };
}

export default async function Page() {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title={financialTitle(result)} />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={financialTitle(result)} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const { roles, usesCommission } = result.user;
  const isManager = hasPrivilegedRole(roles);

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

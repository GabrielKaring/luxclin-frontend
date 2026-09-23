import { FinancialView } from "@/features/financial/components/FinancialView";
import { financialTitle } from "@/features/financial/lib/labels";
import { getCurrentUserResult, type CurrentUserResult } from "@/shared/lib/get-current-user";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

function titleFor(result: CurrentUserResult): string {
  return result.status === "ok" ? financialTitle(result.user.usesCommission) : "Financeiro";
}

export async function generateMetadata() {
  return { title: `${titleFor(await getCurrentUserResult())} · Luxclin` };
}

export default async function Page() {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title={titleFor(result)} />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={titleFor(result)} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const { roles, usesCommission } = result.user;

  return <FinancialView isManager={hasPrivilegedRole(roles)} usesCommission={usesCommission} />;
}

import { FinancialView } from "@/features/financial/components/FinancialView";
import { getCurrentUserResult, type CurrentUserResult } from "@/shared/lib/get-current-user";
import { LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

// O nome da tela acompanha o do menu: sem comissão, o que sobra ali é o
// faturamento. Perfil ilegível cai no neutro, porque nem se sabe qual vale.
function financialTitle(result: CurrentUserResult): string {
  if (result.status === "unavailable") return "Financeiro";

  return result.status === "ok" && !result.user.usesCommission ? "Financeiro" : "Comissões";
}

export async function generateMetadata() {
  // O cache() do getCurrentUserResult evita a segunda leitura do /me.
  return { title: `${financialTitle(await getCurrentUserResult())} · LuxClin` };
}

export default async function Page() {
  const result = await getCurrentUserResult();

  // O layout privado barra a entrada direta, mas não a navegação por link: o
  // Next não re-renderiza o layout compartilhado ao trocar só de segmento.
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

  // Sem comissão, o faturamento é da gestão — prometê-lo ao profissional seria
  // falso. O que ele ainda alcança depende do mês, e daí não cabe em subtítulo.
  return isManager ? "Faturamento gerado pelos atendimentos concluídos do período." : undefined;
}

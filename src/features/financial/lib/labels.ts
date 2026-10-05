export function financialTitle(usesCommission: boolean): string {
  return usesCommission ? "Comissões" : "Financeiro";
}

export function financialSubtitle(
  usesCommission: boolean,
  viewsReports: boolean,
): string | undefined {
  if (usesCommission) return "Extrato das comissões geradas pelos atendimentos do período.";

  return viewsReports ? "Faturamento gerado pelos atendimentos concluídos do período." : undefined;
}

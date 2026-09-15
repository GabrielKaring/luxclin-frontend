export function financialTitle(usesCommission: boolean): string {
  return usesCommission ? "Comissões" : "Financeiro";
}

export function financialSubtitle(usesCommission: boolean, isManager: boolean): string | undefined {
  if (usesCommission) return "Extrato das comissões geradas pelos atendimentos do período.";

  return isManager ? "Faturamento gerado pelos atendimentos concluídos do período." : undefined;
}

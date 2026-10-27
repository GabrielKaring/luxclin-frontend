export const UNFINISHED_PREVIEW = 5;

export function unfinishedCountLabel(total: number): string {
  return total === 1
    ? "1 atendimento iniciado e não finalizado"
    : `${total} atendimentos iniciados e não finalizados`;
}

export function ownUnfinishedMessage(total: number): string {
  return `Você tem ${unfinishedCountLabel(total)}. Sem finalizar, a comissão não é lançada.`;
}

import { formatDate } from "@/shared/lib/utils";

export function reviewTitle(count: number): string {
  return count === 1
    ? "1 agendamento precisa de revisão"
    : `${count} agendamentos precisam de revisão`;
}

export function reviewMessage(count: number, firstDate: string): string {
  const when = formatDate(firstDate);

  return count === 1
    ? `Ele é em ${when}. Combine um novo horário com o paciente.`
    : `O primeiro é em ${when}. Combine um novo horário com os pacientes.`;
}

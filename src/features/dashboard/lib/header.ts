import { hourAt, safeTimeZone } from "@/shared/lib/datetime";
import { formatCurrency } from "@/shared/lib/utils";

const AFTERNOON_FROM = 12;
const EVENING_FROM = 18;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function periodGreeting(hour: number): string {
  if (hour < AFTERNOON_FROM) return "Bom dia";
  if (hour < EVENING_FROM) return "Boa tarde";

  return "Boa noite";
}

export function greetingFor(name: string | undefined, timeZone?: string): string {
  const period = periodGreeting(hourAt(new Date().toISOString(), timeZone));
  const first = name?.trim().split(/\s+/)[0];

  return first ? `${period}, ${first}` : period;
}

export function todayLabel(timeZone?: string, now: number = Date.now()): string {
  return capitalize(
    new Date(now).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      timeZone: safeTimeZone(timeZone),
    }),
  );
}

export function appointmentsLabel(total: number): string {
  return total === 1 ? "1 agendamento hoje" : `${total} agendamentos hoje`;
}

export function attendancesLabel(total: number): string {
  return total === 1 ? "1 atendimento hoje" : `${total} atendimentos hoje`;
}

export function commissionTodayLabel(amount: number): string {
  return `${formatCurrency(amount)} em comissão hoje`;
}

export function completedTodayLabel(total: number, commission: number | null): string {
  const completed = total === 1 ? "atendimento concluído" : "atendimentos concluídos";

  return commission === null ? completed : `${completed} · ${commissionTodayLabel(commission)}`;
}

import { hourAt, safeTimeZone } from "@/shared/lib/datetime";

const AFTERNOON_FROM = 12;
const EVENING_FROM = 18;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function greetingFor(name: string | undefined, timeZone?: string): string {
  const hour = hourAt(new Date().toISOString(), timeZone);
  const period = hour < AFTERNOON_FROM ? "Bom dia" : hour < EVENING_FROM ? "Boa tarde" : "Boa noite";
  const first = name?.trim().split(/\s+/)[0];

  return first ? `${period}, ${first}` : period;
}

export function todayLabel(timeZone?: string): string {
  return capitalize(
    new Date().toLocaleDateString("pt-BR", {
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

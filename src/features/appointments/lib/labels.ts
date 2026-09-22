import { dayOfMonth } from "@/shared/lib/datetime";

function monthName(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", { month: "long" });
}

function shortDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
}

export function fullDate(date: string): string {
  const label = new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function weekLabel(days: string[]): string {
  const first = days[0];
  const last = days[days.length - 1];
  const firstMonth = monthName(first);
  const lastMonth = monthName(last);

  if (firstMonth === lastMonth) {
    return `Semana de ${dayOfMonth(first)} a ${dayOfMonth(last)} de ${lastMonth}`;
  }

  return `Semana de ${dayOfMonth(first)} de ${firstMonth} a ${dayOfMonth(last)} de ${lastMonth}`;
}

export function describePeriod(label: string, total: number): string {
  if (total === 0) return `${label} · nenhum agendamento`;

  return total === 1 ? `${label} · 1 agendamento` : `${label} · ${total} agendamentos`;
}

export function describeInReview(count: number, firstDate: string): string {
  const when = shortDate(firstDate);

  return count === 1
    ? `1 agendamento está em revisão, em ${when}.`
    : `${count} agendamentos estão em revisão. O primeiro é em ${when}.`;
}

export function monthLabel(date: string): string {
  const label = new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

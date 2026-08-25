import { formatCurrency } from "@/shared/lib/utils";

export function formatAppointmentDate(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone,
  });
}

export function formatAppointmentTime(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

export function formatFullDate(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone,
  });
}

export function todayAtClinic(timeZone: string | undefined): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(Date.now());

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)!.value;

  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function formatPrice(value: string): string {
  return formatCurrency(Number(value));
}

export function formatDuration(minutes: number | null): string | null {
  if (!minutes) return null;

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

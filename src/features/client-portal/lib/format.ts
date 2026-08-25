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

export function todayOnDevice(): string {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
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

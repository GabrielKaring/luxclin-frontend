import { calendarDate, formatTime, safeTimeZone } from "@/shared/lib/datetime";
import { formatCurrency } from "@/shared/lib/utils";

function formatAppointmentDate(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: safeTimeZone(timeZone),
  });
}

export function formatAppointmentTime(iso: string, timeZone: string | undefined): string {
  return formatTime(iso, timeZone);
}

export function formatFullDate(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: safeTimeZone(timeZone),
  });
}

export function todayAtClinic(timeZone: string | undefined): string {
  return calendarDate(Date.now(), timeZone);
}

function withClinicHint(shown: string, onDevice: string): string {
  return shown === onDevice ? shown : `${shown} (horário da clínica)`;
}

function when(iso: string, timeZone: string | undefined): string {
  return `${formatAppointmentDate(iso, timeZone)} às ${formatAppointmentTime(iso, timeZone)}`;
}

export function formatWhenAtClinic(iso: string, timeZone: string | undefined): string {
  return withClinicHint(when(iso, timeZone), when(iso, undefined));
}

export function formatFullDateAtClinic(iso: string, timeZone: string | undefined): string {
  return withClinicHint(formatFullDate(iso, timeZone), formatFullDate(iso, undefined));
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

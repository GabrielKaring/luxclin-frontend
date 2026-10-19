import { calendarDate } from "@/shared/lib/datetime";

export function agendaAppointmentHref(
  id: string,
  startsAt: string,
  timeZone?: string,
): string {
  const date = calendarDate(startsAt, timeZone);

  return `/appointments?date=${date}&appointment=${encodeURIComponent(id)}`;
}

import { calendarDate, formatDateTimeIn, formatTime, shiftCalendarDate } from "@/shared/lib/datetime";
import type { ProfessionalAbsence } from "@/shared/types/professional";
import type { AbsenceSchema } from "../schemas";

const LAST_INSTANT_OFFSET_MS = 1;
const MIDNIGHT = "00:00";

export function lastAbsenceDay(endsAt: string, timeZone?: string): string {
  return calendarDate(new Date(endsAt).getTime() - LAST_INSTANT_OFFSET_MS, timeZone);
}

export function isAllDayAbsence(absence: ProfessionalAbsence, timeZone?: string): boolean {
  return (
    formatTime(absence.starts_at, timeZone) === MIDNIGHT &&
    formatTime(absence.ends_at, timeZone) === MIDNIGHT
  );
}

function shortDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function absencePeriodLabel(absence: ProfessionalAbsence, timeZone?: string): string {
  if (!isAllDayAbsence(absence, timeZone)) {
    return `${formatDateTimeIn(absence.starts_at, timeZone)} a ${formatDateTimeIn(absence.ends_at, timeZone)}`;
  }

  const first = calendarDate(absence.starts_at, timeZone);
  const last = lastAbsenceDay(absence.ends_at, timeZone);

  return first === last ? shortDate(first) : `${shortDate(first)} a ${shortDate(last)}`;
}

export function absenceFormValues(
  absence: ProfessionalAbsence | undefined,
  timeZone?: string,
): AbsenceSchema {
  if (!absence) {
    return { all_day: true, start_date: "", end_date: "", start_time: "", end_time: "", reason: "" };
  }

  const allDay = isAllDayAbsence(absence, timeZone);

  return {
    all_day: allDay,
    start_date: calendarDate(absence.starts_at, timeZone),
    end_date: allDay
      ? lastAbsenceDay(absence.ends_at, timeZone)
      : calendarDate(absence.ends_at, timeZone),
    start_time: allDay ? "" : formatTime(absence.starts_at, timeZone),
    end_time: allDay ? "" : formatTime(absence.ends_at, timeZone),
    reason: absence.reason ?? "",
  };
}

export interface AbsencePayload {
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export function absencePayload(data: AbsenceSchema): AbsencePayload {
  const reason = data.reason.trim() || null;

  if (data.all_day) {
    return {
      starts_at: `${data.start_date} 00:00:00`,
      ends_at: `${shiftCalendarDate(data.end_date, 1)} 00:00:00`,
      reason,
    };
  }

  return {
    starts_at: `${data.start_date} ${data.start_time}:00`,
    ends_at: `${data.end_date} ${data.end_time}:00`,
    reason,
  };
}

export function absenceStartDate(payload: AbsencePayload): string {
  return payload.starts_at.slice(0, 10);
}

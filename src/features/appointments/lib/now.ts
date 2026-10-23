import { calendarDate, formatTime, instantAt } from "@/shared/lib/datetime";

const MINUTE_IN_MS = 60_000;
const MINUTES_PER_HOUR = 60;

export interface AgendaNow {
  day: string;
  minute: number;
  label: string;
}

export interface NowPosition {
  row: number;
  offset: number;
}

export function agendaNow(instant: number, timeZone?: string): AgendaNow {
  const day = calendarDate(instant, timeZone);
  const dayStart = Date.parse(instantAt(day, "00:00", timeZone));

  return {
    day,
    minute: (instant - dayStart) / MINUTE_IN_MS,
    label: formatTime(new Date(instant).toISOString(), timeZone),
  };
}

export function nowPosition(now: AgendaNow, hours: readonly number[]): NowPosition | null {
  const lastHour = hours.at(-1);
  if (lastHour === undefined) return null;

  const start = hours[0] * MINUTES_PER_HOUR;
  const end = (lastHour + 1) * MINUTES_PER_HOUR;

  if (now.minute < start || now.minute >= end) return null;

  const elapsed = now.minute - start;

  return { row: Math.floor(elapsed / MINUTES_PER_HOUR), offset: elapsed % MINUTES_PER_HOUR };
}

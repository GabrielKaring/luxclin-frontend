import type { ClinicBusinessHour } from "@/shared/types/clinic";

const FALLBACK_FIRST_HOUR = 8;
const FALLBACK_LAST_HOUR = 18;
const LAST_RENDERABLE_HOUR = 23;

function parseHour(time: string | null): number | null {
  if (!time) return null;

  const hour = Number(time.split(":")[0]);

  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
}

function parseClosingHour(time: string | null): number | null {
  const hour = parseHour(time);

  return hour === 0 ? LAST_RENDERABLE_HOUR : hour;
}

function isHour(value: number | null): value is number {
  return value !== null;
}

export function agendaHours(
  businessHours: ClinicBusinessHour[] | undefined,
  weekdays: number[],
  occupiedHours: number[] = [],
): number[] {
  const open = (businessHours ?? []).filter(
    (hour) => hour.is_open && weekdays.includes(hour.weekday),
  );

  const openings = open.map((hour) => parseHour(hour.opening_time)).filter(isHour);
  const closings = open.map((hour) => parseClosingHour(hour.closing_time)).filter(isHour);
  const occupied = occupiedHours.filter(Number.isInteger);

  const opensAt = openings.length > 0 ? Math.min(...openings) : FALLBACK_FIRST_HOUR;
  const closesAt = closings.length > 0 ? Math.max(...closings) : FALLBACK_LAST_HOUR;

  const first = Math.min(opensAt, ...occupied);
  const last = Math.max(closesAt, ...occupied);

  if (last <= first) return [first];

  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

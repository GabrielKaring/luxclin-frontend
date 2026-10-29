const VALIDATED = new Map<string, boolean>();

export function safeTimeZone(timezone: string | null | undefined): string | undefined {
  if (!timezone) return undefined;

  const known = VALIDATED.get(timezone);
  if (known !== undefined) return known ? timezone : undefined;

  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: timezone });
    VALIDATED.set(timezone, true);

    return timezone;
  } catch {
    VALIDATED.set(timezone, false);

    return undefined;
  }
}

export function formatTime(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: safeTimeZone(timeZone),
  });
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && CALENDAR_DATE.test(value);
}

export function shiftCalendarDate(date: string, days: number): string {
  if (!CALENDAR_DATE.test(date)) return date;

  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(year, month - 1, day + days);

  return [
    shifted.getFullYear(),
    String(shifted.getMonth() + 1).padStart(2, "0"),
    String(shifted.getDate()).padStart(2, "0"),
  ].join("-");
}

export function localDate(date: string): Date | undefined {
  if (!CALENDAR_DATE.test(date)) return undefined;

  const [year, month, day] = date.split("-").map(Number);

  return new Date(year, month - 1, day);
}

const DISPLAY_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const MIN_DISPLAY_YEAR = 1900;

export function maskDisplayDate(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);

  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("/");
}

export function displayDate(date: string): string {
  if (!CALENDAR_DATE.test(date)) return "";

  const [year, month, day] = date.split("-");

  return `${day}/${month}/${year}`;
}

export function parseDisplayDate(text: string): string | undefined {
  const match = DISPLAY_DATE.exec(text.trim());
  if (!match) return undefined;

  const [, day, month, year] = match;
  if (Number(year) < MIN_DISPLAY_YEAR) return undefined;

  const candidate = new Date(Number(year), Number(month) - 1, Number(day));

  if (
    candidate.getFullYear() !== Number(year) ||
    candidate.getMonth() !== Number(month) - 1 ||
    candidate.getDate() !== Number(day)
  ) {
    return undefined;
  }

  return `${year}-${month}-${day}`;
}

export function todayDate(timeZone?: string): string {
  return calendarDate(Date.now(), timeZone);
}

const CALENDAR_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function calendarFormatter(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? "";
  const cached = CALENDAR_FORMATTERS.get(key);

  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  CALENDAR_FORMATTERS.set(key, formatter);

  return formatter;
}

export function calendarDate(instant: string | number | Date, timeZone?: string): string {
  if (isCalendarDate(instant)) return instant;

  const parts = calendarFormatter(safeTimeZone(timeZone)).formatToParts(new Date(instant));

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

const MONTH_YEAR_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function monthYearFormatter(timeZone: string | undefined): Intl.DateTimeFormat {
  const key = timeZone ?? "";
  const cached = MONTH_YEAR_FORMATTERS.get(key);

  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("pt-BR", { timeZone, month: "short", year: "numeric" });
  MONTH_YEAR_FORMATTERS.set(key, formatter);

  return formatter;
}

export function monthYearLabel(instant: string | number | Date, timeZone?: string): string {
  const parts = monthYearFormatter(safeTimeZone(timeZone)).formatToParts(new Date(instant));

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";

  return `${part("month").replace(".", "").toLowerCase()}/${part("year")}`;
}

const WALL_CLOCK_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function wallClockFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = WALL_CLOCK_FORMATTERS.get(timeZone);

  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  WALL_CLOCK_FORMATTERS.set(timeZone, formatter);

  return formatter;
}

function zoneOffset(instant: number, timeZone: string): number {
  const parts = wallClockFormatter(timeZone).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((candidate) => candidate.type === type)?.value);

  const asUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );

  return asUtc - instant;
}

export function hourAt(iso: string, timeZone?: string): number {
  const zone = safeTimeZone(timeZone);
  const at = new Date(iso);

  if (!zone) return at.getHours();

  return new Date(at.getTime() + zoneOffset(at.getTime(), zone)).getUTCHours();
}

export function instantAt(date: string, time: string, timeZone?: string): string {
  const zone = safeTimeZone(timeZone);
  const asUtc = Date.parse(`${date}T${time}:00Z`);

  if (!zone || Number.isNaN(asUtc)) return new Date(`${date}T${time}:00`).toISOString();

  const guess = asUtc - zoneOffset(asUtc, zone);

  return new Date(asUtc - zoneOffset(guess, zone)).toISOString();
}

const HOUR_IN_MS = 60 * 60 * 1000;

const RELATIVE_UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 24 * HOUR_IN_MS],
  ["hour", HOUR_IN_MS],
  ["minute", 60 * 1000],
];

let relativeFormatter: Intl.RelativeTimeFormat | undefined;

export function relativeTimeLabel(instant: string, now = Date.now()): string {
  const elapsed = now - new Date(instant).getTime();

  if (Number.isNaN(elapsed)) return "";

  const unit = RELATIVE_UNITS.find(([, size]) => elapsed >= size);

  if (!unit) return "agora";

  relativeFormatter ??= new Intl.RelativeTimeFormat("pt-BR", { style: "short", numeric: "always" });

  return relativeFormatter.format(-Math.floor(elapsed / unit[1]), unit[0]).replace(/\.$/, "");
}

export function withinNextHours(instant: string, hours: number, now = Date.now()): boolean {
  const at = new Date(instant).getTime();

  if (Number.isNaN(at)) return false;

  return at >= now && at <= now + hours * HOUR_IN_MS;
}

export function startOfWeek(date: string): string {
  if (!CALENDAR_DATE.test(date)) return date;

  const weekday = weekdayOf(date);

  return shiftCalendarDate(date, weekday === 0 ? -6 : 1 - weekday);
}

export function weekDays(date: string, length = 7): string[] {
  const first = startOfWeek(date);

  return Array.from({ length }, (_, index) => shiftCalendarDate(first, index));
}

export function weekdayOf(date: string): number {
  if (!CALENDAR_DATE.test(date)) return Number.NaN;

  const [year, month, day] = date.split("-").map(Number);

  return new Date(year, month - 1, day).getDay();
}

export function weekdayLabel(date: string): string {
  if (!CALENDAR_DATE.test(date)) return date;

  const [year, month, day] = date.split("-").map(Number);
  const label = new Date(year, month - 1, day).toLocaleDateString("pt-BR", { weekday: "short" });

  return label.replace(".", "").charAt(0).toUpperCase() + label.replace(".", "").slice(1);
}

export function dayOfMonth(date: string): string {
  return CALENDAR_DATE.test(date) ? date.split("-")[2] : date;
}

export function formatDateTimeIn(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: safeTimeZone(timeZone),
  });
}

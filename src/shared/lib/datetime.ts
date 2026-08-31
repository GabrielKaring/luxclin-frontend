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

export function calendarDate(instant: string | number | Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

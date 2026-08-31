const HOUR_IN_MS = 60 * 60 * 1000;

export function withinNextHours(instant: string, hours: number, now = Date.now()): boolean {
  const at = new Date(instant).getTime();

  if (Number.isNaN(at)) return false;

  return at >= now && at <= now + hours * HOUR_IN_MS;
}

export function durationLabel(startsAt: string, endsAt: string): string {
  const minutes = Math.round(
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000,
  );

  return Number.isFinite(minutes) ? `${minutes}min` : "";
}

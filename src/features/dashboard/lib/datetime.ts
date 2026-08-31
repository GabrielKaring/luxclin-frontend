export function durationLabel(startsAt: string, endsAt: string): string {
  const minutes = Math.round(
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000,
  );

  return Number.isFinite(minutes) ? `${minutes}min` : "";
}

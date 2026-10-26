import type { TimelineEntry } from "@/shared/types/medicalRecord";

export function previousSession(
  entries: readonly TimelineEntry[],
  appointmentId: string,
  scheduledAt: string,
): TimelineEntry | null {
  const limit = Date.parse(scheduledAt);
  if (Number.isNaN(limit)) return null;

  return entries.reduce<TimelineEntry | null>((latest, entry) => {
    const date = Date.parse(entry.date);
    if (entry.appointment_id === appointmentId || Number.isNaN(date) || date >= limit) return latest;

    return latest && Date.parse(latest.date) >= date ? latest : entry;
  }, null);
}

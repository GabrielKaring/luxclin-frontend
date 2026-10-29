import {
  LuxReminderMarker,
  LuxReviewMarker,
  LuxStatusBadge,
  type AppointmentStatus,
} from "@/shared/ui";

const STATUSES: AppointmentStatus[] = [
  "scheduled",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
];

export function StatusLegend() {
  return (
    <fieldset
      aria-label="Legenda dos status da agenda"
      className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5"
    >
      {STATUSES.map((status) => (
        <LuxStatusBadge key={status} status={status} />
      ))}
      <LuxReviewMarker />
      <LuxReminderMarker />
    </fieldset>
  );
}

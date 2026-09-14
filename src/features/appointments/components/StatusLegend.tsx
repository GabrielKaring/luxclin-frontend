import { LuxReviewMarker, LuxStatusBadge, type AppointmentStatus } from "@/shared/ui";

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
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 shadow-sm">
      <span className="text-caption mr-1">Legenda:</span>
      {STATUSES.map((status) => (
        <LuxStatusBadge key={status} status={status} />
      ))}
      <LuxReviewMarker />
    </div>
  );
}

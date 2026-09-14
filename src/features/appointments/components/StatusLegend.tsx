import { cn } from "@/shared/lib/utils";
import {
  LuxReviewMarker,
  statusLabel,
  statusSwatchColors,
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
    <div
      role="group"
      aria-label="Legenda dos status da agenda"
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption"
    >
      {STATUSES.map((status) => (
        <span key={status} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn("size-2 rounded-xs", statusSwatchColors[status])}
          />
          {statusLabel(status)}
        </span>
      ))}
      <LuxReviewMarker />
    </div>
  );
}

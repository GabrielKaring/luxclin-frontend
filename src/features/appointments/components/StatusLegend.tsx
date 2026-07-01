import { LuxStatusBadge, type AppointmentStatus } from "@/shared/ui";

const STATUSES: AppointmentStatus[] = [
  "scheduled",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
];

/** CA04 — legenda de cores sempre visível acima da grade. */
export function StatusLegend() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-200 bg-white px-4 py-2.5">
      <span className="text-caption mr-1">Legenda:</span>
      {STATUSES.map((status) => (
        <LuxStatusBadge key={status} status={status} />
      ))}
    </div>
  );
}

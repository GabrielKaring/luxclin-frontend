"use client";

import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { cn } from "@/shared/lib/utils";
import { LuxBadge, LuxMeter, LuxSkeleton } from "@/shared/ui";
import {
  EQUIPMENT_STATUS_BADGE,
  equipmentSituation,
  type EquipmentOccupancyState,
} from "../lib/equipmentOccupancy";
import { occupancyTone } from "../lib/occupancy";

export function EquipmentOccupancyCell({
  state,
}: Readonly<{ state: EquipmentOccupancyState }>) {
  const timeZone = useClinicTimezone();

  if (state.kind === "loading") {
    return (
      <div role="status" aria-label="Carregando ocupação" className="space-y-2">
        <LuxSkeleton className="h-4 w-24" />
        <LuxSkeleton className="h-1.5 w-full" />
      </div>
    );
  }

  if (state.kind === "error") {
    return <span className="text-body-sm text-neutral-600">Indisponível</span>;
  }

  const { entry } = state;
  if (!entry) return <span className="text-body-sm text-neutral-600">—</span>;

  const badge = EQUIPMENT_STATUS_BADGE[entry.status];
  const situation = equipmentSituation(entry, timeZone);

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <LuxBadge variant={badge.variant} dot>
          {badge.label}
        </LuxBadge>
        <span title={situation.text} className={cn("truncate text-body-sm", situation.className)}>
          {situation.text}
        </span>
      </div>
      {entry.status !== "inactive" && (
        <LuxMeter
          label="Ocupação hoje"
          value={entry.rate}
          tone={occupancyTone(entry.rate)}
          emptyLabel="Fechada"
        />
      )}
    </div>
  );
}

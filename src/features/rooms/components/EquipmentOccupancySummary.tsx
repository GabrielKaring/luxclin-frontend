"use client";

import { LuxMeter, LuxSkeleton } from "@/shared/ui";
import type { EquipmentOccupancyToday } from "@/shared/types/equipment";
import { occupancyTone } from "../lib/occupancy";

const LABEL = "Ocupação dos equipamentos hoje";

function emptyLabel(data: EquipmentOccupancyToday | undefined): string {
  if (!data) return "Indisponível";
  if (data.equipment.every((entry) => entry.status === "inactive")) return "Sem aparelho ativo";

  return "Fechada";
}

export function EquipmentOccupancySummary({
  data,
  isError,
}: Readonly<{ data: EquipmentOccupancyToday | undefined; isError: boolean }>) {
  if (!data && !isError) {
    return (
      <div role="status" aria-label="Carregando ocupação dos equipamentos" className="max-w-sm space-y-2">
        <LuxSkeleton className="h-4 w-56" />
        <LuxSkeleton className="h-1.5 w-full" />
      </div>
    );
  }

  return (
    <LuxMeter
      className="max-w-sm"
      label={LABEL}
      value={data?.rate ?? null}
      tone={occupancyTone(data?.rate ?? null)}
      emptyLabel={emptyLabel(data)}
    />
  );
}

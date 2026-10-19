import type { LuxBadgeVariant } from "@/shared/ui";
import type {
  EquipmentOccupancyEntry,
  EquipmentOccupancyStatus,
  EquipmentOccupancyToday,
} from "@/shared/types/equipment";
import { inUseLabel, maintenanceLabel, type RoomSituation } from "./occupancy";

export const EQUIPMENT_STATUS_BADGE: Record<
  EquipmentOccupancyStatus,
  { label: string; variant: LuxBadgeVariant }
> = {
  in_use: { label: "Em uso", variant: "danger" },
  free: { label: "Livre", variant: "success" },
  maintenance: { label: "Manutenção", variant: "warning" },
  inactive: { label: "Inativo", variant: "neutral" },
};

export type EquipmentOccupancyState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; entry: EquipmentOccupancyEntry | undefined };

export function equipmentSituation(
  entry: EquipmentOccupancyEntry,
  timeZone?: string,
): RoomSituation {
  if (entry.status === "inactive") {
    return { text: "Fora da ocupação do dia", className: "text-neutral-600" };
  }
  if (entry.status === "maintenance" && entry.maintenance) {
    return { text: maintenanceLabel(entry.maintenance, timeZone), className: "text-warning-fg" };
  }
  if (entry.status === "in_use" && entry.in_use) {
    return { text: inUseLabel(entry.in_use, timeZone), className: "text-neutral-800" };
  }

  return { text: "Nenhum atendimento agora", className: "text-neutral-600" };
}

export function occupancyStateFor(query: {
  isError: boolean;
  data: EquipmentOccupancyToday | undefined;
}): (equipmentId: string) => EquipmentOccupancyState {
  const { data } = query;
  if (!data) {
    const state: EquipmentOccupancyState = query.isError ? { kind: "error" } : { kind: "loading" };
    return () => state;
  }

  const byId = new Map(data.equipment.map((entry) => [entry.id, entry]));

  return (equipmentId) => ({ kind: "ready", entry: byId.get(equipmentId) });
}

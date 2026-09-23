import { formatDate } from "@/shared/lib/utils";
import { calendarDate, formatTime } from "@/shared/lib/datetime";
import type { LuxMeterTone } from "@/shared/ui";
import type { RoomInUse, RoomMaintenance, RoomOccupancyEntry } from "@/shared/types/room";

const HIGH_OCCUPANCY = 85;
const MEDIUM_OCCUPANCY = 60;

export function occupancyTone(rate: number | null): LuxMeterTone {
  if (rate === null) return "primary";
  if (rate >= HIGH_OCCUPANCY) return "danger";
  if (rate >= MEDIUM_OCCUPANCY) return "warning";

  return "success";
}

export function inUseLabel(inUse: RoomInUse, timeZone?: string): string {
  return `${inUse.client_name} · ${inUse.professional_name} até ${formatTime(inUse.ends_at, timeZone)}`;
}

export function maintenanceLabel(maintenance: RoomMaintenance, timeZone?: string): string {
  const returnsOn = formatDate(calendarDate(maintenance.ends_at, timeZone));

  return `Em manutenção · previsão de retorno ${returnsOn}`;
}

export function byRoomId(
  rooms: RoomOccupancyEntry[] | undefined,
): Map<string, RoomOccupancyEntry> {
  return new Map((rooms ?? []).map((room) => [room.id, room]));
}

export interface RoomSituation {
  text: string;
  className: string;
}

export function roomSituation(
  occupancy: RoomOccupancyEntry | undefined,
  timeZone?: string,
): RoomSituation {
  if (!occupancy) return { text: "—", className: "text-neutral-600" };
  if (occupancy.maintenance) {
    return { text: maintenanceLabel(occupancy.maintenance, timeZone), className: "text-warning-fg" };
  }
  if (occupancy.in_use) {
    return { text: inUseLabel(occupancy.in_use, timeZone), className: "text-neutral-800" };
  }

  return { text: "Nenhum atendimento agora", className: "text-neutral-600" };
}

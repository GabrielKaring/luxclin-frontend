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

import type { Room, RoomInUse, RoomMaintenance } from "./room";

export interface Equipment {
  id: string;
  name: string;
  model: string | null;
  serial_number: string | null;
  is_active: boolean;
  room_id: string | null;
  room: Room | null;
  sessions_count: number;
  created_at: string;
}

export interface PaginatedEquipment {
  data: Equipment[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export type EquipmentOccupancyStatus = "inactive" | "maintenance" | "in_use" | "free";

export interface EquipmentOccupancyEntry {
  id: string;
  name: string;
  room: { id: string; name: string } | null;
  is_active: boolean;
  status: EquipmentOccupancyStatus;
  rate: number | null;
  busy_minutes: number;
  in_use: RoomInUse | null;
  maintenance: RoomMaintenance | null;
}

export interface EquipmentOccupancyToday {
  date: string;
  rate: number | null;
  busy_minutes: number;
  available_minutes: number;
  maintenance_upcoming: number;
  equipment: EquipmentOccupancyEntry[];
}

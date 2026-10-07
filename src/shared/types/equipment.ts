import type { Room } from "./room";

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

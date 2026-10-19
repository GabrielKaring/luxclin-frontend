export interface Room {
  id: string;
  name: string;
  capacity: number;
  is_active: boolean;
  created_at: string;
}

export interface PaginatedRooms {
  data: Room[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface RoomInUse {
  appointment_id: string;
  client_name: string;
  professional_name: string;
  ends_at: string;
}

export interface RoomMaintenance {
  window_id: string;
  ends_at: string;
  notes: string | null;
}

export interface RoomOccupancyEntry {
  id: string;
  name: string;
  rate: number | null;
  busy_minutes: number;
  in_use: RoomInUse | null;
  maintenance: RoomMaintenance | null;
}

export interface RoomOccupancyToday {
  date: string;
  rate: number | null;
  busy_minutes: number;
  available_minutes: number;
  maintenance_upcoming: number;
  rooms: RoomOccupancyEntry[];
}

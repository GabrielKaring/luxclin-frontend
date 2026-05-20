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

export type MaintainableType = "room" | "equipment";

export interface MaintenanceWindow {
  id: string;
  resource: {
    type: MaintainableType;
    id: string;
    name?: string | null;
  };
  starts_at: string;
  ends_at: string;
  notes: string | null;
  created_at: string;
}

export interface ScheduledMaintenanceWindow extends MaintenanceWindow {
  flagged_for_review: number;
}

export interface PaginatedMaintenanceWindows {
  data: MaintenanceWindow[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

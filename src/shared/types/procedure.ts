export interface Procedure {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: string;
  commission_type: "percentage" | "fixed";
  commission_value: string;
  available_online: boolean;
  is_active: boolean;
  created_at: string;
}

export interface PaginatedProcedures {
  data: Procedure[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

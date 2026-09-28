export interface ProcedureProfessional {
  id: string;
  name: string;
}

export interface ProcedureEquipment {
  id: string;
  name: string;
}

export const PROCEDURE_CATEGORY_VALUES = [
  "facial",
  "body",
  "technology",
  "injectable",
  "evaluation",
  "other",
] as const;

export type ProcedureCategory = (typeof PROCEDURE_CATEGORY_VALUES)[number];

export interface Procedure {
  id: string;
  name: string;
  description: string | null;
  category: ProcedureCategory | null;
  category_label: string | null;
  duration_minutes: number;
  price: string;
  commission_type: "percentage" | "fixed";
  commission_value: string;
  room_required: boolean;
  available_online: boolean;
  is_active: boolean;
  equipment?: ProcedureEquipment[];
  professionals?: ProcedureProfessional[];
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

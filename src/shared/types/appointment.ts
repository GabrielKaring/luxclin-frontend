export interface Appointment {
  id: string;
  patient_id: string;
  professional_id: string;
  procedure_id: string;
  room_id?: string;
  equipment_id?: string;
  scheduled_at: string;
  ends_at?: string;
  duration_minutes: number;
  status: "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled" | "no_show";
  notes?: string;
  created_at: string;
  updated_at: string;

  patient_name?: string;
  professional_name?: string;
  procedure_name?: string;
  room_name?: string;
}

export const RECORD_ENABLED_STATUSES = ["in_progress", "completed"] as const satisfies readonly Appointment["status"][];

export function allowsMedicalRecord(status: Appointment["status"] | undefined): boolean {
  return RECORD_ENABLED_STATUSES.some((allowed) => allowed === status);
}

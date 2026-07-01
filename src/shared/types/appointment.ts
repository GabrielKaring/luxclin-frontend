export interface Appointment {
  id: string;
  patient_id: string;
  professional_id: string;
  room_id?: string;
  equipment_id?: string;
  scheduled_at: string;
  ends_at?: string;
  duration_minutes: number;
  status: "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled";
  notes?: string;
  created_at: string;
  updated_at: string;

  // Rótulos desnormalizados para exibição na grade (opcionais).
  patient_name?: string;
  professional_name?: string;
  procedure_name?: string;
  room_name?: string;
}

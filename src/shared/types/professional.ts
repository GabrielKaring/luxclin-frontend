import type { ProcedureCategory } from "./procedure";

export interface ProfessionalAbsence {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
}

export interface ProfessionalSpecialty {
  value: ProcedureCategory;
  label: string;
}

export interface Professional {
  id: string;
  name: string;
  email: string;
  role: string | null;
  is_owner: boolean;
  is_active: boolean;
  pending_activation: boolean;
  job_title: string | null;
  council_registration: string | null;
  specialties: ProfessionalSpecialty[];
  procedure_ids: string[];
  upcoming_appointments_count: number;
  current_absence: ProfessionalAbsence | null;
  next_absence: ProfessionalAbsence | null;
}

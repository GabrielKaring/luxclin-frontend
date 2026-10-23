import type { Appointment } from "@/shared/types/appointment";
import type { Professional } from "@/shared/types/professional";

export function professional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: "p1",
    name: "Ana",
    email: "ana@clinica.com",
    role: "professional",
    is_owner: false,
    is_active: true,
    pending_activation: false,
    job_title: null,
    council_registration: null,
    specialties: [],
    procedure_ids: [],
    upcoming_appointments_count: 0,
    current_absence: null,
    next_absence: null,
    ...overrides,
  };
}

export function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "a1",
    patient_id: "c1",
    professional_id: "p1",
    procedure_id: "pr1",
    equipment_ids: [],
    scheduled_at: "2026-10-08T13:00:00Z",
    duration_minutes: 30,
    status: "scheduled",
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
    ...overrides,
  };
}

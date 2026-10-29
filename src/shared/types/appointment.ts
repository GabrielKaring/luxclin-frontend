export type ReminderNotSentReason =
  | "quota_exhausted"
  | "missing_email"
  | "undeliverable_address"
  | "delivery_failed";

export type AppointmentReminder =
  | { status: "queued" }
  | { status: "sent"; sentAt: string | null }
  | { status: "not_sent"; reason: ReminderNotSentReason | null };

export interface Appointment {
  id: string;
  patient_id: string;
  professional_id: string;
  procedure_id: string;
  room_id?: string;
  equipment_ids: string[];
  scheduled_at: string;
  ends_at?: string;
  duration_minutes: number;
  status: "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled" | "no_show";
  notes?: string;
  review_reason?: string;
  generates_commission?: boolean;
  reminder: AppointmentReminder | null;
  created_at: string;
  updated_at: string;

  patient_name?: string;
  professional_name?: string;
  procedure_name?: string;
  room_name?: string;
}

export function toAppointmentStatus(status: string): Appointment["status"] {
  switch (status) {
    case "pending":
      return "scheduled";
    case "confirmed":
    case "in_progress":
    case "completed":
    case "cancelled":
    case "no_show":
      return status;
    default:
      return "scheduled";
  }
}

export const RECORD_ENABLED_STATUSES: readonly Appointment["status"][] = ["in_progress", "completed"];

export function allowsMedicalRecord(status: Appointment["status"] | undefined): boolean {
  return !!status && RECORD_ENABLED_STATUSES.includes(status);
}

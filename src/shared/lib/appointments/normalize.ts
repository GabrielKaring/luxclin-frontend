import {
  toAppointmentStatus,
  type Appointment,
  type AppointmentReminder,
  type ReminderNotSentReason,
} from "@/shared/types/appointment";

export interface ApiAppointmentReminder {
  status: string;
  reason?: string | null;
  sent_at?: string | null;
}

export interface ApiAppointment {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  notes: string | null;
  review_reason: string | null;
  client_id: string;
  professional_id: string;
  procedure_id: string;
  room_id: string | null;
  equipment_ids: string[];
  client?: { id: string; name: string } | null;
  professional?: { id: string; name: string } | null;
  procedure?: { id: string; name: string; duration_minutes: number } | null;
  room?: { id: string; name: string } | null;
  generates_commission?: boolean;
  reminder?: ApiAppointmentReminder | null;
  created_at: string;
}

const NOT_SENT_REASONS: readonly ReminderNotSentReason[] = [
  "quota_exhausted",
  "missing_email",
  "undeliverable_address",
  "delivery_failed",
];

function notSentReason(reason: string | null | undefined): ReminderNotSentReason | null {
  return NOT_SENT_REASONS.find((known) => known === reason) ?? null;
}

function normalizeReminder(
  reminder: ApiAppointmentReminder | null | undefined,
): AppointmentReminder | null {
  switch (reminder?.status) {
    case "queued":
      return { status: "queued" };
    case "sent":
      return { status: "sent", sentAt: reminder.sent_at ?? null };
    case "not_sent":
      return { status: "not_sent", reason: notSentReason(reminder.reason) };
    default:
      return null;
  }
}

function durationMinutes(startsAt: string, endsAt: string | null): number {
  if (!endsAt) return 0;
  return Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
}

export function normalizeAppointment(dto: ApiAppointment): Appointment {
  return {
    id: dto.id,
    patient_id: dto.client_id,
    professional_id: dto.professional_id,
    procedure_id: dto.procedure_id,
    room_id: dto.room_id ?? undefined,
    equipment_ids: dto.equipment_ids,
    scheduled_at: dto.starts_at,
    ends_at: dto.ends_at ?? undefined,
    duration_minutes: durationMinutes(dto.starts_at, dto.ends_at),
    status: toAppointmentStatus(dto.status),
    notes: dto.notes ?? undefined,
    review_reason: dto.review_reason ?? undefined,
    generates_commission: dto.generates_commission,
    reminder: normalizeReminder(dto.reminder),
    created_at: dto.created_at,
    updated_at: dto.created_at,
    patient_name: dto.client?.name,
    professional_name: dto.professional?.name,
    procedure_name: dto.procedure?.name,
    room_name: dto.room?.name,
  };
}

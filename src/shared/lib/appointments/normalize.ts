import { toAppointmentStatus, type Appointment } from "@/shared/types/appointment";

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
  created_at: string;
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
    created_at: dto.created_at,
    updated_at: dto.created_at,
    patient_name: dto.client?.name,
    professional_name: dto.professional?.name,
    procedure_name: dto.procedure?.name,
    room_name: dto.room?.name,
  };
}

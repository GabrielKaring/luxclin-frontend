import type { Appointment } from "@/shared/types/appointment";

/** Shape retornado pelo backend (AppointmentResource). */
export interface ApiAppointment {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  notes: string | null;
  client_id: string;
  professional_id: string;
  procedure_id: string;
  room_id: string | null;
  equipment_id: string | null;
  client?: { id: string; name: string } | null;
  professional?: { id: string; name: string } | null;
  procedure?: { id: string; name: string; duration_minutes: number } | null;
  room?: { id: string; name: string } | null;
  created_at: string;
}

/**
 * Converte o status do backend para o domínio visual do Design System.
 * O backend usa `pending` como estado inicial e `no_show` para faltas.
 */
function mapStatus(status: string): Appointment["status"] {
  switch (status) {
    case "pending":
      return "scheduled";
    case "no_show":
      return "cancelled";
    case "confirmed":
    case "in_progress":
    case "completed":
    case "cancelled":
      return status;
    default:
      return "scheduled";
  }
}

function durationMinutes(startsAt: string, endsAt: string | null): number {
  if (!endsAt) return 0;
  return Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
}

/** Normaliza um agendamento da API para o modelo de UI. */
export function normalizeAppointment(dto: ApiAppointment): Appointment {
  return {
    id: dto.id,
    patient_id: dto.client_id,
    professional_id: dto.professional_id,
    room_id: dto.room_id ?? undefined,
    equipment_id: dto.equipment_id ?? undefined,
    scheduled_at: dto.starts_at,
    ends_at: dto.ends_at ?? undefined,
    duration_minutes: durationMinutes(dto.starts_at, dto.ends_at),
    status: mapStatus(dto.status),
    notes: dto.notes ?? undefined,
    created_at: dto.created_at,
    updated_at: dto.created_at,
    patient_name: dto.client?.name,
    professional_name: dto.professional?.name,
    procedure_name: dto.procedure?.name,
    room_name: dto.room?.name,
  };
}

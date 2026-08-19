import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { toAppointmentStatus } from "@/shared/types/appointment";

export interface ApiPortalAppointment {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  price: string | null;
  procedure?: { id: string; name: string; duration_minutes?: number | null } | null;
  professional?: { id: string; name: string } | null;
}

export function normalizePortalAppointment(dto: ApiPortalAppointment): PortalAppointment {
  return {
    id: dto.id,
    status: toAppointmentStatus(dto.status),
    starts_at: dto.starts_at,
    ends_at: dto.ends_at ?? null,
    price: dto.price ?? null,
    procedure: dto.procedure
      ? {
          id: dto.procedure.id,
          name: dto.procedure.name,
          duration_minutes: dto.procedure.duration_minutes ?? null,
        }
      : null,
    professional: dto.professional ?? null,
  };
}

export const CANCEL_WINDOW_HOURS = 24;

const CANCELLABLE_STATUSES: readonly PortalAppointment["status"][] = ["scheduled", "confirmed"];

const STANDING_STATUSES: readonly PortalAppointment["status"][] = [
  "scheduled",
  "confirmed",
  "in_progress",
];

export function isOpen(appointment: PortalAppointment): boolean {
  return CANCELLABLE_STATUSES.includes(appointment.status);
}

export function isStanding(appointment: PortalAppointment): boolean {
  return STANDING_STATUSES.includes(appointment.status);
}

const VOIDED_STATUSES: readonly PortalAppointment["status"][] = ["cancelled", "no_show"];

export function isVoided(appointment: PortalAppointment): boolean {
  return VOIDED_STATUSES.includes(appointment.status);
}

export function isUpcoming(appointment: PortalAppointment, now = new Date()): boolean {
  return new Date(appointment.starts_at) > now;
}

export function hasNotEnded(appointment: PortalAppointment, now = new Date()): boolean {
  return new Date(appointment.ends_at ?? appointment.starts_at) > now;
}

export function hoursUntilStart(appointment: PortalAppointment, now = new Date()): number {
  return (new Date(appointment.starts_at).getTime() - now.getTime()) / 3_600_000;
}

export function canCancel(appointment: PortalAppointment, now = new Date()): boolean {
  return isOpen(appointment) && hoursUntilStart(appointment, now) >= CANCEL_WINDOW_HOURS;
}

function byStartAsc(a: PortalAppointment, b: PortalAppointment): number {
  return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
}

export function nextAppointment(
  appointments: readonly PortalAppointment[],
  now = new Date()
): PortalAppointment | undefined {
  return appointments
    .filter((appointment) => isStanding(appointment) && hasNotEnded(appointment, now))
    .sort(byStartAsc)[0];
}

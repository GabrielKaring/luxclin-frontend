import type { Appointment } from "@/shared/types/appointment";

export function canConfirmPresence(appointment: Appointment): boolean {
  return appointment.status === "scheduled" && new Date(appointment.scheduled_at) > new Date();
}

export function isOpen(appointment: Appointment): boolean {
  return appointment.status === "scheduled" || appointment.status === "confirmed";
}

export function canMarkNoShow(appointment: Appointment): boolean {
  return isOpen(appointment) && new Date(appointment.scheduled_at) <= new Date();
}

export function needsReview(appointment: Appointment): boolean {
  return !!appointment.review_reason && isOpen(appointment);
}

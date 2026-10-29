import type { Appointment } from "@/shared/types/appointment";

export function isOpen(appointment: Appointment): boolean {
  return appointment.status === "scheduled" || appointment.status === "confirmed";
}

export function needsReview(appointment: Appointment): boolean {
  return !!appointment.review_reason && isOpen(appointment);
}

export function reminderNotSent(appointment: Appointment): boolean {
  return appointment.reminder?.status === "not_sent" && isOpen(appointment);
}

import type { Appointment } from "@/shared/types/appointment";

/** O `pending` da API chega aqui como `scheduled` — ver `normalizeAppointment`. */
export function canConfirmPresence(appointment: Appointment): boolean {
  return appointment.status === "scheduled" && new Date(appointment.scheduled_at) > new Date();
}

export function canMarkNoShow(appointment: Appointment): boolean {
  const isOpen = appointment.status === "scheduled" || appointment.status === "confirmed";
  return isOpen && new Date(appointment.scheduled_at) <= new Date();
}

import type { Appointment } from "@/shared/types/appointment";

export function commissionRecipient(appointment: Appointment): string | undefined {
  if (appointment.generates_commission !== true) return undefined;

  return appointment.professional_name || "a profissional do atendimento";
}

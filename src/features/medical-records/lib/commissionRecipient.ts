import type { Appointment } from "@/shared/types/appointment";

export function commissionRecipient(appointment: Appointment, usesCommission: boolean): string | undefined {
  if (!usesCommission) return undefined;

  return appointment.professional_name || "a profissional do atendimento";
}

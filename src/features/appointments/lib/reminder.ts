import { formatDateTimeIn } from "@/shared/lib/datetime";
import type { AppointmentReminder, ReminderNotSentReason } from "@/shared/types/appointment";

const NOT_SENT_REASONS: Record<ReminderNotSentReason, string> = {
  quota_exhausted: "Cota de e-mails esgotada",
  missing_email: "Paciente sem e-mail",
  undeliverable_address: "E-mail da paciente não recebe mensagens",
  delivery_failed: "Falha no envio",
};

export function reminderLabel(reminder: AppointmentReminder, timeZone?: string): string {
  switch (reminder.status) {
    case "queued":
      return "Na fila de envio";
    case "sent":
      return reminder.sentAt ? `Enviado em ${formatDateTimeIn(reminder.sentAt, timeZone)}` : "Enviado";
    case "not_sent":
      return reminder.reason ? `Não enviado: ${NOT_SENT_REASONS[reminder.reason]}` : "Não enviado";
  }
}

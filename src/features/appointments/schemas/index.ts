import { z } from "zod";

export const appointmentSchema = z.object({
  patient_id: z.string().uuid("Selecione um paciente"),
  professional_id: z.string().uuid("Selecione um profissional"),
  room_id: z.string().uuid().optional(),
  equipment_id: z.string().uuid().optional(),
  scheduled_at: z.string().datetime("Data/hora inválida"),
  duration_minutes: z.number().min(15, "Duração mínima de 15 minutos"),
  notes: z.string().max(1000).optional(),
});

export type AppointmentSchema = z.infer<typeof appointmentSchema>;

export const novoAgendamentoSchema = z.object({
  patient_id:     z.string().min(1, "Selecione um paciente"),
  procedure_id:   z.string().min(1, "Selecione um procedimento"),
  date:           z.string().min(1, "Informe a data"),
  time:           z.string().min(1, "Informe o horário"),
  professional_id: z.string().min(1, "Selecione um profissional"),
  room_id:        z.string().optional(),
  notes:          z.string().max(1000).optional(),
});

export type NovoAgendamento = z.infer<typeof novoAgendamentoSchema>;

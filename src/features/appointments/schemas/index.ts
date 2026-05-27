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
  pacienteId:      z.string().min(1, "Selecione um paciente"),
  procedimentoId:  z.string().min(1, "Selecione um procedimento"),
  data:            z.string().min(1, "Informe a data"),
  horario:         z.string().min(1, "Informe o horário"),
  profissionalId:  z.string().min(1, "Selecione um profissional"),
  salaId:          z.string().optional(),
  observacoes:     z.string().max(1000).optional(),
});

export type NovoAgendamento = z.infer<typeof novoAgendamentoSchema>;

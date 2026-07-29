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

export const newAppointmentFormSchema = z.object({
  patient_id: z.string().min(1, "Selecione um paciente"),
  procedure_id: z.string().min(1, "Selecione um procedimento"),
  date: z.string().min(1, "Informe a data"),
  time: z.string().min(1, "Informe o horário"),
  professional_id: z.string().min(1, "Selecione um profissional"),
  room_id: z.string().min(1, "Selecione uma sala"),
  notes: z.string().max(1000).optional(),
});

export type NewAppointmentForm = z.infer<typeof newAppointmentFormSchema>;

export const createAppointmentSchema = z.object({
  client_id: z.string().uuid(),
  professional_id: z.string().uuid(),
  procedure_id: z.string().uuid(),
  room_id: z.string().uuid(),
  starts_at: z.string(),
  notes: z.string().max(1000).optional(),
});

export type CreateAppointmentSchema = z.infer<typeof createAppointmentSchema>;

export const updateAppointmentSchema = z.object({
  professional_id: z.string().uuid(),
  procedure_id: z.string().uuid(),
  room_id: z.string().uuid(),
  starts_at: z.string(),
  notes: z.string().max(1000).nullable(),
});

export type UpdateAppointmentSchema = z.infer<typeof updateAppointmentSchema>;

export const cancelAppointmentSchema = z.object({
  reason: z.string().min(1, "Informe o motivo do cancelamento").max(1000),
});

export type CancelAppointmentSchema = z.infer<typeof cancelAppointmentSchema>;

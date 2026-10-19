import { z } from "zod";

export const appointmentFormSchema = z.object({
  patient_id: z.string().min(1, "Selecione um paciente"),
  procedure_id: z.string().min(1, "Selecione um procedimento"),
  date: z.string().min(1, "Informe a data"),
  time: z.string().min(1, "Informe o horário"),
  professional_id: z.string().min(1, "Selecione um profissional"),
  room_id: z.string().min(1, "Selecione uma sala"),
  notes: z.string().max(1000).optional(),
});

export type AppointmentForm = z.infer<typeof appointmentFormSchema>;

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

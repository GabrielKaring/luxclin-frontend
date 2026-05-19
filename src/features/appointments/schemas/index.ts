import { z } from "zod";

export const agendamentoSchema = z.object({
  patient_id: z.string().uuid("Selecione um paciente"),
  professional_id: z.string().uuid("Selecione um profissional"),
  room_id: z.string().uuid().optional(),
  equipment_id: z.string().uuid().optional(),
  scheduled_at: z.string().datetime("Data/hora inválida"),
  duration_minutes: z.number().min(15, "Duração mínima de 15 minutos"),
  notes: z.string().max(1000).optional(),
});

export type AgendamentoSchema = z.infer<typeof agendamentoSchema>;

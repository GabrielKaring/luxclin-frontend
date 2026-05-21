import { z } from "zod";

export const createEquipmentSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255),
  model: z.string().max(255).optional().or(z.literal("")),
  serial_number: z.string().max(255).optional().or(z.literal("")),
  room_id: z.string().uuid().optional().or(z.literal("")),
});

export const updateEquipmentSchema = createEquipmentSchema;

export type CreateEquipmentSchema = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentSchema = z.infer<typeof updateEquipmentSchema>;

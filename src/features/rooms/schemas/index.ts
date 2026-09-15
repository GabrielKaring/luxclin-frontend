import { z } from "zod";

export const createRoomSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  capacity: z.coerce
    .number()
    .int("Capacidade deve ser um número inteiro")
    .min(1, "Capacidade mínima é 1"),
});

export const updateRoomSchema = createRoomSchema;

export type CreateRoomSchema = z.infer<typeof createRoomSchema>;
export type UpdateRoomSchema = z.infer<typeof updateRoomSchema>;

export const createEquipmentSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255),
  model: z.string().max(255).optional().or(z.literal("")),
  serial_number: z.string().max(255).optional().or(z.literal("")),
  room_id: z.string().uuid().optional().or(z.literal("")),
});

export const updateEquipmentSchema = createEquipmentSchema;

export type CreateEquipmentSchema = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentSchema = z.infer<typeof updateEquipmentSchema>;

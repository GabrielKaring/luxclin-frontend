import { z } from "zod";

export const createRoomSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  capacity: z.coerce
    .number<number>()
    .int("Capacidade deve ser um número inteiro")
    .min(1, "Capacidade mínima é 1"),
});

export const updateRoomSchema = createRoomSchema;

export type CreateRoomSchema = z.infer<typeof createRoomSchema>;
export type UpdateRoomSchema = z.infer<typeof updateRoomSchema>;

export const createEquipmentSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255, "Nome deve ter no máximo 255 caracteres"),
  model: z.string().max(255).optional().or(z.literal("")),
  serial_number: z.string().max(255).optional().or(z.literal("")),
  room_id: z.guid().optional().or(z.literal("")),
});

export const updateEquipmentSchema = createEquipmentSchema;

export type CreateEquipmentSchema = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentSchema = z.infer<typeof updateEquipmentSchema>;

export const maintenanceSchema = z
  .object({
    maintainable_type: z.enum(["room", "equipment"]),
    maintainable_id: z.string().min(1, "Escolha o recurso"),
    starts_at: z.string().min(1, "Informe o início"),
    ends_at: z.string().min(1, "Informe o fim"),
    notes: z.string().max(1000, "Use no máximo 1000 caracteres").optional(),
  })
  .refine((data) => !data.starts_at || !data.ends_at || data.ends_at > data.starts_at, {
    path: ["ends_at"],
    error: "O fim precisa ser depois do início",
  });

export type MaintenanceSchema = z.infer<typeof maintenanceSchema>;

import { z } from "zod";

export const createRoomSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255),
  capacity: z.coerce.number().int().min(1, "Capacidade mínima é 1"),
});

export const updateRoomSchema = createRoomSchema;

export type CreateRoomSchema = z.infer<typeof createRoomSchema>;
export type UpdateRoomSchema = z.infer<typeof updateRoomSchema>;

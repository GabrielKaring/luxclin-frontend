import { z } from "zod";

export const createProcedureSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255),
  description: z.string().max(1000).optional().or(z.literal("")),
  duration_minutes: z.coerce.number().int().min(5, "Duração mínima é 5 minutos"),
  price: z.coerce.number().min(0, "Preço não pode ser negativo"),
  commission_type: z.enum(["percentage", "fixed"]),
  commission_value: z.coerce.number().min(0),
  available_online: z.boolean(),
});

export type CreateProcedureSchema = z.infer<typeof createProcedureSchema>;

import { z } from "zod";

export const createProcedureSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  description: z
    .string()
    .max(1000, "Descrição deve ter no máximo 1000 caracteres")
    .optional()
    .or(z.literal("")),
  duration_minutes: z.coerce
    .number()
    .int("Duração deve ser em minutos inteiros")
    .min(5, "Duração mínima é 5 minutos"),
  price: z.coerce.number().min(0, "Preço não pode ser negativo"),
  commission_type: z.enum(["percentage", "fixed"]),
  commission_value: z.coerce
    .number()
    .min(0, "Valor da comissão não pode ser negativo"),
  available_online: z.boolean(),
});

export type CreateProcedureSchema = z.infer<typeof createProcedureSchema>;

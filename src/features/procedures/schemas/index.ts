import { z } from "zod";
import { PROCEDURE_CATEGORY_VALUES } from "@/shared/types/procedure";

export const procedureSchema = z
  .object({
    name: z
      .string()
      .min(1, "Nome é obrigatório")
      .max(255, "Nome deve ter no máximo 255 caracteres"),
    description: z
      .string()
      .max(1000, "Descrição deve ter no máximo 1000 caracteres")
      .optional()
      .or(z.literal("")),
    category: z.enum(PROCEDURE_CATEGORY_VALUES).or(z.literal("")),
    duration_minutes: z.coerce
      .number<number>()
      .int("Duração deve ser em minutos inteiros")
      .min(15, "Duração mínima é 15 minutos")
      .max(480, "Duração máxima é 480 minutos"),
    price: z.coerce.number<number>().gt(0, "Preço deve ser maior que zero"),
    commission_type: z.enum(["percentage", "fixed"]),
    commission_value: z.coerce
      .number<number>()
      .min(0, "Valor da comissão não pode ser negativo"),
    room_required: z.boolean(),
    available_online: z.boolean(),
    equipment_ids: z.array(z.string()),
    professional_ids: z.array(z.string()),
  })
  .refine(
    (data) => data.commission_type !== "percentage" || data.commission_value <= 100,
    {
      path: ["commission_value"],
      error: "O valor de comissão percentual não pode ultrapassar 100%.",
    },
  )
  .refine(
    (data) =>
      data.commission_type !== "fixed" ||
      data.price <= 0 ||
      data.commission_value < data.price,
    {
      path: ["commission_value"],
      error: "A comissão fixa deve ser menor que o preço do procedimento.",
    },
  );

export type ProcedureSchema = z.infer<typeof procedureSchema>;

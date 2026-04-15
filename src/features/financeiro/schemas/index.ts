import { z } from "zod";

export const transacaoSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.number().positive("Valor deve ser positivo"),
  description: z.string().min(1, "Descrição é obrigatória"),
  category: z.string().optional(),
  date: z.string().datetime("Data inválida"),
});

export type TransacaoSchema = z.infer<typeof transacaoSchema>;

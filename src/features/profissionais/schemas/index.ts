import { z } from "zod";

export const profissionalSchema = z.object({
  name: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  specialty: z.string().min(1, "Especialidade é obrigatória"),
  commission_percentage: z
    .number()
    .min(0)
    .max(100, "Porcentagem deve ser entre 0 e 100"),
});

export type ProfissionalSchema = z.infer<typeof profissionalSchema>;

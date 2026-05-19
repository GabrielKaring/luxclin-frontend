import { z } from "zod";

export const pacienteSchema = z.object({
  name: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z.string().optional(),
  birth_date: z.string().optional(),
  cpf: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export type PacienteSchema = z.infer<typeof pacienteSchema>;

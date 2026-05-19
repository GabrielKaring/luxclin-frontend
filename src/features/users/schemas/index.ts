import { z } from "zod";

export const createUsuarioSchema = z.object({
  name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  role: z.enum(["admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
});

export const updateUsuarioSchema = z.object({
  name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  role: z.enum(["admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
  is_active: z.boolean(),
});

export type CreateUsuarioSchema = z.infer<typeof createUsuarioSchema>;
export type UpdateUsuarioSchema = z.infer<typeof updateUsuarioSchema>;

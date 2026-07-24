import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  role: z.enum(["admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
});

export const updateUserSchema = z.object({
  name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  // `owner` é aceito para que atualizar um owner (inclusive só desativá-lo)
  // reenvie o papel real; atribuí-lo continua barrado pelo backend (403).
  role: z.enum(["owner", "admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
  is_active: z.boolean(),
});

export type CreateUserSchema = z.infer<typeof createUserSchema>;
export type UpdateUserSchema = z.infer<typeof updateUserSchema>;

import { z } from "zod";
import { professionalProfileSchema } from "@/shared/lib/professional-profile";
import { attendsPatients } from "../lib/roles";

export const createUserSchema = z
  .object({
    name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
    email: z.string().email("E-mail inválido"),
    role: z.enum(["owner", "admin", "professional", "receptionist"], {
      errorMap: () => ({ message: "Selecione um papel válido" }),
    }),
    is_professional: z.boolean(),
    job_title: z.string(),
    council_registration: z.string(),
    procedure_ids: z.array(z.string()),
  })
  .superRefine((data, ctx) => {
    if (!attendsPatients(data.role, data.is_professional)) return;

    const profile = professionalProfileSchema.safeParse(data);
    if (profile.success) return;

    for (const issue of profile.error.issues) ctx.addIssue(issue);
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

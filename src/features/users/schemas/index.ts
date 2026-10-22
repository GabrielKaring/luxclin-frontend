import { z } from "zod";
import { professionalProfileSchema } from "@/shared/lib/professional-profile";
import { createsProfile } from "../lib/roles";

const roleProfileFields = {
  role: z.enum(["owner", "admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
  is_professional: z.boolean(),
  job_title: z.string(),
  council_registration: z.string(),
  procedure_ids: z.array(z.string()),
};

export type RoleProfileValues = z.infer<z.ZodObject<typeof roleProfileFields>>;

function requireProfileWhenCreated(hasProfile: boolean) {
  return (data: RoleProfileValues, ctx: z.RefinementCtx) => {
    if (!createsProfile(data.role, data.is_professional, hasProfile)) return;

    const profile = professionalProfileSchema.safeParse(data);
    if (profile.success) return;

    for (const issue of profile.error.issues) ctx.addIssue(issue);
  };
}

export const createUserSchema = z
  .object({
    name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
    email: z.string().email("E-mail inválido"),
    ...roleProfileFields,
  })
  .superRefine(requireProfileWhenCreated(false));

const updateUserFields = z.object({
  name: z.string().min(2, "Nome deve ter ao menos 2 caracteres"),
  // `owner` é aceito para que atualizar um owner (inclusive só desativá-lo)
  // reenvie o papel real; atribuí-lo continua barrado pelo backend (403).
  ...roleProfileFields,
  is_active: z.boolean(),
});

export function updateUserSchema(hasProfile: boolean) {
  return updateUserFields.superRefine(requireProfileWhenCreated(hasProfile));
}

export type CreateUserSchema = z.infer<typeof createUserSchema>;
export type UpdateUserSchema = z.infer<typeof updateUserFields>;

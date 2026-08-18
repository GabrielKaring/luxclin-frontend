import { z } from "zod";

export const resendInviteSchema = z.object({
  email: z.string().min(1, "Informe o e-mail").email("E-mail inválido"),
});

export type ResendInviteSchema = z.infer<typeof resendInviteSchema>;

import { z } from "zod";
import { PHONE_PATTERN } from "@/shared/lib/phone";

export const portalProfileSchema = z.object({
  phone: z
    .string()
    .min(1, "Telefone é obrigatório")
    .regex(PHONE_PATTERN, "Telefone inválido (use (00) 00000-0000)"),
});

export type PortalProfileSchema = z.infer<typeof portalProfileSchema>;

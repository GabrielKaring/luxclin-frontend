import { z } from "zod";
import { isValidCpf } from "@/shared/lib/cpf";
import { PHONE_PATTERN } from "@/shared/lib/phone";

export const resendInviteSchema = z.object({
  email: z.string().min(1, "Informe o e-mail").email("E-mail inválido"),
});

export type ResendInviteSchema = z.infer<typeof resendInviteSchema>;

export const onboardingPasswordSchema = z
  .object({
    password: z.string().min(8, "A senha deve ter no mínimo 8 caracteres"),
    password_confirmation: z.string().min(1, "Confirme a senha"),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "As senhas não conferem",
    path: ["password_confirmation"],
  });

export type OnboardingPasswordSchema = z.infer<typeof onboardingPasswordSchema>;

export const onboardingProfileSchema = z.object({
  name: z.string().min(2, "Nome deve ter no mínimo 2 caracteres").max(255, "Nome deve ter no máximo 255 caracteres"),
  cpf: z
    .string()
    .min(1, "CPF é obrigatório")
    .refine((value) => isValidCpf(value), "CPF inválido (dígito verificador)"),
  phone: z
    .string()
    .min(1, "Telefone é obrigatório")
    .regex(PHONE_PATTERN, "Telefone inválido (use (00) 00000-0000)"),
});

export type OnboardingProfileSchema = z.infer<typeof onboardingProfileSchema>;

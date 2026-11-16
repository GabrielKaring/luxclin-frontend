import { z } from "zod";
import { isValidCpf } from "@/shared/lib/cpf";
import { passwordSchema } from "@/shared/lib/password";
import { PHONE_PATTERN } from "@/shared/lib/phone";

export const loginSchema = z.object({
  email: z.email("E-mail inválido"),
  password: z.string().min(8, "A senha deve ter no mínimo 8 caracteres"),
});

export type LoginSchema = z.infer<typeof loginSchema>;

const accountEmailSchema = z
  .string()
  .min(1, "Informe o e-mail")
  .regex(z.regexes.email, "E-mail inválido")
  .max(255, "E-mail deve ter no máximo 255 caracteres");

export const forgotPasswordSchema = z.object({
  email: accountEmailSchema,
});

export type ForgotPasswordSchema = z.infer<typeof forgotPasswordSchema>;

export const REGISTER_FIELD_MAX_LENGTH = 255;

const REGISTER_TOO_LONG_MESSAGE = `Use no máximo ${REGISTER_FIELD_MAX_LENGTH} caracteres.`;

function requiredRegisterText(emptyMessage: string) {
  return z
    .string()
    .trim()
    .min(1, emptyMessage)
    .max(REGISTER_FIELD_MAX_LENGTH, REGISTER_TOO_LONG_MESSAGE);
}

export const registerClinicSchema = z.object({
  clinicName: requiredRegisterText("Informe o nome da clínica."),
  ownerName: requiredRegisterText("Informe seu nome."),
  email: requiredRegisterText("Informe seu e-mail.").regex(
    z.regexes.email,
    "Digite um e-mail válido, como nome@clinica.com.br."
  ),
  termsAccepted: z.boolean().refine((accepted) => accepted, {
    error: "Para criar a conta, aceite os Termos de uso e a Política de privacidade.",
  }),
});

export type RegisterClinicSchema = z.infer<typeof registerClinicSchema>;

export const registerPatientSchema = z.object({
  name: requiredRegisterText("Informe seu nome."),
  email: requiredRegisterText("Informe seu e-mail.").regex(
    z.regexes.email,
    "Digite um e-mail válido, como nome@email.com.br."
  ),
  cpf: z
    .string()
    .trim()
    .min(1, "Informe seu CPF.")
    .refine((value) => isValidCpf(value), "Confira o CPF: os dígitos não formam um CPF válido."),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || PHONE_PATTERN.test(value),
      "Digite o telefone com DDD, como (11) 98888-7777."
    ),
});

export type RegisterPatientSchema = z.infer<typeof registerPatientSchema>;

export const emailChangeSchema = z.object({
  email: accountEmailSchema,
  currentPassword: z.string().min(1, "Informe sua senha atual"),
});

export type EmailChangeSchema = z.infer<typeof emailChangeSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe sua senha atual"),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirme a senha"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "As senhas não coincidem.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.password !== data.currentPassword, {
    error: "A nova senha precisa ser diferente da atual.",
    path: ["password"],
  });

export type ChangePasswordSchema = z.infer<typeof changePasswordSchema>;

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirme a senha"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    error: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export type NewPasswordSchema = z.infer<typeof newPasswordSchema>;

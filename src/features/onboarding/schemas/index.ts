import { z } from "zod";
import { isValidCpf } from "@/shared/lib/cpf";
import { passwordSchema } from "@/shared/lib/password";
import { PHONE_PATTERN } from "@/shared/lib/phone";
import { ZIP_CODE_PATTERN } from "@/shared/lib/zip-code";
import { HALF_HOUR_PATTERN, TIMEZONE_VALUES } from "@/shared/lib/clinic-schedule";
import { STATES } from "../lib/states";

export const resendInviteSchema = z.object({
  email: z.string().min(1, "Informe o e-mail").email("E-mail inválido"),
});

export type ResendInviteSchema = z.infer<typeof resendInviteSchema>;

export const onboardingPasswordSchema = z
  .object({
    password: passwordSchema,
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

const CNPJ_MAX_LENGTH = 18;

export const onboardingClinicSchema = z.object({
  legal_name: z
    .string()
    .trim()
    .min(2, "Razão social deve ter no mínimo 2 caracteres")
    .max(255, "Razão social deve ter no máximo 255 caracteres"),
  document: z
    .string()
    .trim()
    .min(1, "CNPJ é obrigatório")
    .max(CNPJ_MAX_LENGTH, `CNPJ deve ter no máximo ${CNPJ_MAX_LENGTH} caracteres`),
  phone: z
    .string()
    .min(1, "Telefone é obrigatório")
    .regex(PHONE_PATTERN, "Telefone inválido (use (00) 00000-0000)"),
  zip_code: z
    .string()
    .min(1, "CEP é obrigatório")
    .regex(ZIP_CODE_PATTERN, "CEP inválido (use 00000-000)"),
  street: z.string().trim().min(1, "Logradouro é obrigatório").max(255, "Logradouro muito longo"),
  number: z.string().trim().min(1, "Número é obrigatório").max(20, "Número muito longo"),
  complement: z.string().trim().max(255, "Complemento muito longo"),
  district: z.string().trim().min(1, "Bairro é obrigatório").max(255, "Bairro muito longo"),
  city: z.string().trim().min(1, "Cidade é obrigatória").max(255, "Cidade muito longa"),
  state: z.enum(STATES, {
    errorMap: () => ({ message: "Selecione o estado" }),
  }),
});

export type OnboardingClinicSchema = z.infer<typeof onboardingClinicSchema>;

export const onboardingClinicWithRegisteredDocumentSchema = onboardingClinicSchema.extend({
  document: z.string(),
});

export const onboardingPreferencesSchema = z
  .object({
    timezone: z.enum(TIMEZONE_VALUES, {
      errorMap: () => ({ message: "Selecione um fuso horário válido" }),
    }),
    opening_time: z.string().regex(HALF_HOUR_PATTERN, "Selecione o horário de abertura"),
    closing_time: z.string().regex(HALF_HOUR_PATTERN, "Selecione o horário de fechamento"),
    uses_commission: z.boolean(),
  })
  .refine((data) => data.opening_time < data.closing_time, {
    message: "O horário de abertura deve ser anterior ao de fechamento",
    path: ["closing_time"],
  });

export type OnboardingPreferencesSchema = z.infer<typeof onboardingPreferencesSchema>;

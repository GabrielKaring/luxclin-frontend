import { z } from "zod";
import { passwordSchema } from "@/shared/lib/password";

export const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(8, "A senha deve ter no mínimo 8 caracteres"),
});

export type LoginSchema = z.infer<typeof loginSchema>;

const accountEmailSchema = z
  .string()
  .min(1, "Informe o e-mail")
  .email("E-mail inválido")
  .max(255, "E-mail deve ter no máximo 255 caracteres");

export const forgotPasswordSchema = z.object({
  email: accountEmailSchema,
});

export type ForgotPasswordSchema = z.infer<typeof forgotPasswordSchema>;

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
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.password !== data.currentPassword, {
    message: "A nova senha precisa ser diferente da atual.",
    path: ["password"],
  });

export type ChangePasswordSchema = z.infer<typeof changePasswordSchema>;

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirme a senha"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "As senhas não coincidem.",
    path: ["confirmPassword"],
  });

export type NewPasswordSchema = z.infer<typeof newPasswordSchema>;

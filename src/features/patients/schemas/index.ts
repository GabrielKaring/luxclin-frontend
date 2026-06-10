import { z } from "zod";
import { isValidCpf } from "@/shared/lib/cpf";

const phoneRegex = /^\(\d{2}\)\s?\d{4,5}-\d{4}$/;

/** Idade (anos completos) a partir de uma data ISO yyyy-mm-dd. */
export function ageFrom(birthDate: string): number {
  const birth = new Date(birthDate);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export const clientSchema = z
  .object({
    full_name: z.string().min(2, "Nome deve ter no mínimo 2 caracteres").max(255),
    cpf: z
      .string()
      .min(1, "CPF é obrigatório")
      .refine((v) => isValidCpf(v), "CPF inválido (dígito verificador)"),
    birth_date: z
      .string()
      .min(1, "Data de nascimento é obrigatória")
      .refine((v) => new Date(v) < new Date(), "Data deve estar no passado"),
    phone: z
      .string()
      .min(1, "Telefone é obrigatório")
      .regex(phoneRegex, "Telefone inválido (use (00) 00000-0000)"),
    email: z.string().email("E-mail inválido").optional().or(z.literal("")),
    gender: z.enum(["male", "female", "other"], { message: "Selecione o gênero" }),
    notes: z.string().max(1000).optional().or(z.literal("")),
    guardian_name: z.string().max(255).optional().or(z.literal("")),
    guardian_cpf: z
      .string()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || isValidCpf(v), "CPF do responsável inválido"),
  })
  .superRefine((data, ctx) => {
    if (data.birth_date && ageFrom(data.birth_date) < 18) {
      if (!data.guardian_name) {
        ctx.addIssue({
          path: ["guardian_name"],
          code: z.ZodIssueCode.custom,
          message: "Obrigatório para menores de 18 anos",
        });
      }
      if (!data.guardian_cpf) {
        ctx.addIssue({
          path: ["guardian_cpf"],
          code: z.ZodIssueCode.custom,
          message: "Obrigatório para menores de 18 anos",
        });
      }
    }
  });

export type ClientSchema = z.infer<typeof clientSchema>;

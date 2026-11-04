import { z } from "zod";
import { isValidCpf } from "@/shared/lib/cpf";
import { PHONE_PATTERN } from "@/shared/lib/phone";
 
interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

function calendarDay(isoDate: string): CalendarDay {
  const [year, month, day] = isoDate.split("-").map(Number);
  return { year, month, day };
}

function localToday(): CalendarDay {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function dayKey({ year, month, day }: CalendarDay): number {
  return year * 10000 + month * 100 + day;
}

function isBeforeToday(isoDate: string): boolean {
  return dayKey(calendarDay(isoDate)) < dayKey(localToday());
}

function ageFrom(birthDate: string): number {
  const birth = calendarDay(birthDate);
  const today = localToday();
  let age = today.year - birth.year;
  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) {
    age--;
  }
  return age;
}

export function isMinor(birthDate: string): boolean {
  return Boolean(birthDate) && ageFrom(birthDate) < 18;
}

export const clientSchema = z
  .object({
    full_name: z
      .string()
      .min(2, "Nome deve ter no mínimo 2 caracteres")
      .max(255, "Nome deve ter no máximo 255 caracteres"),
    cpf: z
      .string()
      .min(1, "CPF é obrigatório")
      .refine((v) => isValidCpf(v), "CPF inválido (dígito verificador)"),
    birth_date: z
      .string()
      .min(1, "Data de nascimento é obrigatória")
      .refine((v) => isBeforeToday(v), "Data deve estar no passado"),
    phone: z
      .string()
      .min(1, "Telefone é obrigatório")
      .regex(PHONE_PATTERN, "Telefone inválido (use (00) 00000-0000)"),
    email: z.string().email("E-mail inválido").optional().or(z.literal("")),
    gender: z.enum(["male", "female", "other"], { message: "Selecione o gênero" }),
    notes: z.string().max(1000).optional().or(z.literal("")),
    guardian_name: z.string().optional().or(z.literal("")),
    guardian_cpf: z.string().optional().or(z.literal("")),
    is_vip: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (!isMinor(data.birth_date)) return;

    if (!data.guardian_name) {
      ctx.addIssue({
        path: ["guardian_name"],
        code: z.ZodIssueCode.custom,
        message: "Obrigatório para menores de 18 anos",
      });
    } else if (data.guardian_name.length > 255) {
      ctx.addIssue({
        path: ["guardian_name"],
        code: z.ZodIssueCode.custom,
        message: "Nome do responsável deve ter no máximo 255 caracteres",
      });
    }
    if (!data.guardian_cpf) {
      ctx.addIssue({
        path: ["guardian_cpf"],
        code: z.ZodIssueCode.custom,
        message: "Obrigatório para menores de 18 anos",
      });
    } else if (!isValidCpf(data.guardian_cpf)) {
      ctx.addIssue({
        path: ["guardian_cpf"],
        code: z.ZodIssueCode.custom,
        message: "CPF do responsável inválido",
      });
    }
  });

export type ClientSchema = z.infer<typeof clientSchema>;

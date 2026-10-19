import { z } from "zod";
import { HALF_HOUR_PATTERN, TIMEZONE_VALUES } from "@/shared/lib/clinic-schedule";

const timeField = z.string().regex(HALF_HOUR_PATTERN, "Selecione um horário válido");

const businessHourSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    is_open: z.boolean(),
    opening_time: timeField.nullable(),
    closing_time: timeField.nullable(),
  })
  .superRefine((day, ctx) => {
    if (!day.is_open) return;

    if (!day.opening_time) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["opening_time"],
        message: "Informe o horário de abertura",
      });
    }

    if (!day.closing_time) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["closing_time"],
        message: "Informe o horário de fechamento",
      });
    }

    if (day.opening_time && day.closing_time && day.opening_time >= day.closing_time) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["closing_time"],
        message: "O horário de abertura deve ser anterior ao de fechamento",
      });
    }
  });

export const clinicSettingsSchema = z.object({
  timezone: z.enum(TIMEZONE_VALUES, {
    errorMap: () => ({ message: "Selecione um fuso horário válido" }),
  }),
  business_hours: z
    .array(businessHourSchema)
    .length(7)
    .refine((days) => days.some((day) => day.is_open), {
      message: "A clínica precisa atender em pelo menos um dia da semana",
    }),
});

export type ClinicSettingsSchema = z.infer<typeof clinicSettingsSchema>;

const optionalText = (max: number) =>
  z.string().max(max, `Use no máximo ${max} caracteres`).optional();

export const clinicProfileSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome fantasia").max(255, "Use no máximo 255 caracteres"),
  legal_name: optionalText(255),
  document: optionalText(20),
  email: z.string().email("E-mail inválido").max(255).or(z.literal("")),
  phone: optionalText(20),
  address: z.object({
    zip_code: optionalText(10),
    street: optionalText(255),
    number: optionalText(20),
    complement: optionalText(255),
    district: optionalText(255),
    city: optionalText(255),
    state: z
      .string()
      .length(2, "Use a sigla de dois caracteres")
      .or(z.literal(""))
      .optional(),
  }),
});

export type ClinicProfileSchema = z.infer<typeof clinicProfileSchema>;

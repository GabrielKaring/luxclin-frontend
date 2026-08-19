import { z } from "zod";
import { HALF_HOUR_PATTERN, TIMEZONE_VALUES } from "@/shared/lib/clinic-schedule";

const timeField = z.string().regex(HALF_HOUR_PATTERN, "Selecione um horário válido");

/**
 * Um dia da grade.
 *
 * O horário só é exigido no dia em que a clínica atende: o dia fechado guarda
 * `null` nos dois campos, e é assim que ele volta do backend. A comparação de
 * abertura e fechamento é lexicográfica porque `H:i` de largura fixa ordena
 * como texto.
 */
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

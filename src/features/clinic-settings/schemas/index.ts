import { z } from "zod";

/**
 * Fusos horários oferecidos na configuração da clínica.
 *
 * Lista curada dos fusos brasileiros em vez da base IANA completa: uma clínica
 * escolhe entre poucas opções conhecidas, e um `<select>` com centenas de
 * entradas seria hostil. O rótulo já traz o offset para dispensar consulta.
 */
export const CLINIC_TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (UTC-3)" },
  { value: "America/Fortaleza", label: "Fortaleza (UTC-3)" },
  { value: "America/Manaus", label: "Manaus (UTC-4)" },
  { value: "America/Cuiaba", label: "Cuiabá (UTC-4)" },
  { value: "America/Rio_Branco", label: "Rio Branco (UTC-5)" },
  { value: "America/Noronha", label: "Fernando de Noronha (UTC-2)" },
] as const;

const TIMEZONE_VALUES = CLINIC_TIMEZONES.map((tz) => tz.value) as [string, ...string[]];

export const WEEKDAYS = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
] as const;

/** Horário no formato `H:i` na granularidade de 30 minutos (00:00 … 23:30). */
const timeField = z
  .string()
  .regex(/^([01]\d|2[0-3]):(00|30)$/, "Selecione um horário válido");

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

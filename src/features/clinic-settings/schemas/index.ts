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

/** Horário no formato `H:i` na granularidade de 30 minutos (00:00 … 23:30). */
const timeField = z
  .string()
  .regex(/^([01]\d|2[0-3]):(00|30)$/, "Selecione um horário válido");

export const clinicSettingsSchema = z
  .object({
    timezone: z.enum(TIMEZONE_VALUES, {
      errorMap: () => ({ message: "Selecione um fuso horário válido" }),
    }),
    opening_time: timeField,
    closing_time: timeField,
  })
  .refine((data) => data.opening_time < data.closing_time, {
    message: "O horário de abertura deve ser anterior ao de fechamento",
    path: ["closing_time"],
  });

export type ClinicSettingsSchema = z.infer<typeof clinicSettingsSchema>;

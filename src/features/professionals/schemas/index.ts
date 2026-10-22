import { z } from "zod";

const profileFields = {
  name: z
    .string()
    .trim()
    .min(1, "Nome é obrigatório")
    .min(2, "Nome deve ter pelo menos 2 caracteres")
    .max(255, "Nome deve ter no máximo 255 caracteres"),
  job_title: z
    .string()
    .trim()
    .min(1, "Função é obrigatória")
    .max(80, "Função deve ter no máximo 80 caracteres"),
  council_registration: z
    .string()
    .trim()
    .max(40, "Registro profissional deve ter no máximo 40 caracteres"),
  procedure_ids: z.array(z.string()),
  role: z.enum(["admin", "professional", "receptionist"], {
    errorMap: () => ({ message: "Selecione um papel válido" }),
  }),
};

export const createProfessionalSchema = z.object({
  ...profileFields,
  email: z
    .string()
    .trim()
    .min(1, "E-mail é obrigatório")
    .email("Informe um e-mail válido")
    .max(255, "E-mail deve ter no máximo 255 caracteres"),
});

export const editProfessionalSchema = z.object({
  ...profileFields,
  email: z.string(),
});

export type ProfessionalSchema = z.infer<typeof createProfessionalSchema>;

export const absenceSchema = z
  .object({
    all_day: z.boolean(),
    start_date: z.string().min(1, "Informe o início da ausência."),
    end_date: z.string().min(1, "Informe o fim da ausência."),
    start_time: z.string(),
    end_time: z.string(),
    reason: z.string().max(255, "Motivo deve ter no máximo 255 caracteres"),
  })
  .superRefine((data, ctx) => {
    if (!data.all_day) {
      if (!data.start_time) {
        ctx.addIssue({ code: "custom", path: ["start_time"], message: "Informe o horário de início." });
      }
      if (!data.end_time) {
        ctx.addIssue({ code: "custom", path: ["end_time"], message: "Informe o horário de fim." });
      }
    }

    if (!data.start_date || !data.end_date) return;

    const startsAt = `${data.start_date} ${data.all_day ? "" : data.start_time}`;
    const endsAt = `${data.end_date} ${data.all_day ? "" : data.end_time}`;
    const endsBeforeStart = data.all_day ? endsAt < startsAt : endsAt <= startsAt;

    if (endsBeforeStart && (data.all_day || (data.start_time && data.end_time))) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "O fim da ausência precisa ser depois do início.",
      });
    }
  });

export type AbsenceSchema = z.infer<typeof absenceSchema>;

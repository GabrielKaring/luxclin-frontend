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

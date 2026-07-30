import { z } from "zod";

/**
 * Formulário de evolução clínica do prontuário.
 * skin_observations é um checklist; applied_products uma lista com autocomplete.
 */
export const medicalRecordSchema = z.object({
  notes: z
    .string()
    .min(3, "Descreva a evolução da sessão")
    .max(10000, "A evolução clínica deve ter no máximo 10.000 caracteres"),
  skin_observations: z.array(z.string()),
  applied_products: z.array(z.string()),
});

export type MedicalRecordSchema = z.infer<typeof medicalRecordSchema>;

export const addendumSchema = z.object({
  notes: z.string().min(3, "Descreva o adendo"),
});

export type AddendumSchema = z.infer<typeof addendumSchema>;

/** Opções pré-definidas do checklist de observações de pele. */
export const SKIN_OBSERVATION_OPTIONS = [
  "Hidratada",
  "Ressecada",
  "Oleosa",
  "Sensível",
  "Com lesões",
  "Hiperpigmentação",
  "Vermelhidão",
  "Sem alterações",
] as const;

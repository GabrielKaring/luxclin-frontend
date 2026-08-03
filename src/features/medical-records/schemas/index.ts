import { z } from "zod";

/** Limite por item de lista (`applied_products`, `skin_observations`) no backend. */
export const MAX_LIST_ITEM_LENGTH = 255;

/**
 * Formulário de evolução clínica do prontuário.
 * skin_observations é um checklist; applied_products uma lista com autocomplete.
 */
export const medicalRecordSchema = z.object({
  notes: z
    .string()
    .min(3, "Descreva a evolução da sessão")
    .max(10000, "A evolução clínica deve ter no máximo 10.000 caracteres"),
  skin_observations: z.array(z.string().max(MAX_LIST_ITEM_LENGTH)),
  applied_products: z.array(z.string().max(MAX_LIST_ITEM_LENGTH)),
});

export type MedicalRecordSchema = z.infer<typeof medicalRecordSchema>;

export const addendumSchema = z.object({
  notes: z
    .string()
    .min(3, "Descreva o adendo")
    .max(10000, "O adendo deve ter no máximo 10.000 caracteres"),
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

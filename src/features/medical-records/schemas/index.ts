import { z } from "zod";

export const MAX_LIST_ITEM_LENGTH = 255;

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

export const clientNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Escreva a anotação")
    .max(5000, "A anotação deve ter no máximo 5.000 caracteres"),
});

export type ClientNoteSchema = z.infer<typeof clientNoteSchema>;

export const DOCUMENT_CATEGORIES = [
  { value: "consent", label: "Termo de consentimento" },
  { value: "exam", label: "Exame" },
  { value: "prescription", label: "Receita" },
  { value: "other", label: "Outro" },
] as const;

export const clientDocumentSchema = z.object({
  category: z.enum(["consent", "exam", "prescription", "other"]),
  name: z.string().max(255, "Use no máximo 255 caracteres").optional(),
});

export type ClientDocumentSchema = z.infer<typeof clientDocumentSchema>;

export const CLIENT_ALERT_TYPES = [
  { value: "allergy", label: "Alergia" },
  { value: "caution", label: "Atenção" },
] as const;

export const clientAlertSchema = z.object({
  type: z.enum(["allergy", "caution"]),
  description: z
    .string()
    .trim()
    .min(1, "Descreva o alerta")
    .max(255, "Use no máximo 255 caracteres"),
});

export type ClientAlertSchema = z.infer<typeof clientAlertSchema>;

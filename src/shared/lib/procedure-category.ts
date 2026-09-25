import type { ProcedureCategory } from "@/shared/types/procedure";

export const PROCEDURE_CATEGORY_VALUES = [
  "facial",
  "body",
  "technology",
  "injectable",
  "evaluation",
  "other",
] as const satisfies readonly ProcedureCategory[];

export const PROCEDURE_CATEGORY_LABELS: Readonly<Record<ProcedureCategory, string>> = {
  facial: "Facial",
  body: "Corporal",
  technology: "Tecnologia",
  injectable: "Injetáveis",
  evaluation: "Avaliação",
  other: "Outros",
};

export const PROCEDURE_CATEGORY_OPTIONS: { value: ProcedureCategory; label: string }[] =
  PROCEDURE_CATEGORY_VALUES.map((value) => ({ value, label: PROCEDURE_CATEGORY_LABELS[value] }));

export const NO_PROCEDURE_CATEGORY_LABEL = "Sem categoria";

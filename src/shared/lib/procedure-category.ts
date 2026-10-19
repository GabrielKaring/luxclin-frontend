import { PROCEDURE_CATEGORY_VALUES, type ProcedureCategory } from "@/shared/types/procedure";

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

export function isProcedureCategory(value: unknown): value is ProcedureCategory {
  const values: readonly unknown[] = PROCEDURE_CATEGORY_VALUES;

  return values.includes(value);
}

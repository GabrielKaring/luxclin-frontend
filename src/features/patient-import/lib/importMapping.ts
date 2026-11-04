import {
  IMPORT_FIELD_LABELS,
  type ImportColumn,
  type ImportField,
  type ImportGender,
} from "./clientImport";

export type ColumnAssignment = readonly (ImportField | null)[];

export type ImportMapping = Partial<Record<ImportField, number>>;

export const IMPORT_FIELDS = Object.keys(IMPORT_FIELD_LABELS) as ImportField[];

const REQUIRED_IMPORT_FIELDS: readonly ImportField[] = ["full_name", "cpf", "birth_date", "phone"];

export const IMPORT_GENDER_LABELS: Record<ImportGender, string> = {
  female: "Feminino",
  male: "Masculino",
  other: "Outro",
};

export function assignmentOf(columns: readonly ImportColumn[]): ColumnAssignment {
  return columns.map((column) => column.field);
}

export function assignmentKey(
  id: string,
  columns: readonly ImportColumn[],
  defaultGender: ImportGender | null,
): string {
  const fields = columns.map((column) => `${column.index}=${column.field ?? ""}`).join(",");

  return `${id}|${fields}|${defaultGender ?? ""}`;
}

export function sameAssignment(a: ColumnAssignment, b: ColumnAssignment): boolean {
  return a.length === b.length && a.every((field, position) => field === b[position]);
}

export function mappingOf(
  columns: readonly ImportColumn[],
  assignment: ColumnAssignment,
): ImportMapping {
  const mapping: ImportMapping = {};

  columns.forEach((column, position) => {
    const field = assignment[position];
    if (field) mapping[field] = column.index;
  });

  return mapping;
}

function listLabels(fields: readonly ImportField[]): string {
  const labels = fields.map((field) => IMPORT_FIELD_LABELS[field]);
  if (labels.length === 1) return labels[0];

  return `${labels.slice(0, -1).join(", ")} e ${labels.at(-1)}`;
}

export function assignmentProblem(assignment: ColumnAssignment): string | null {
  const repeated = IMPORT_FIELDS.filter(
    (field) => assignment.filter((assigned) => assigned === field).length > 1,
  );
  if (repeated.length > 0) {
    return `Cada campo vai em uma coluna só. Escolha uma coluna para ${listLabels(repeated)}.`;
  }

  const missing = REQUIRED_IMPORT_FIELDS.filter((field) => !assignment.includes(field));
  if (missing.length > 0) return `Associe uma coluna a ${listLabels(missing)}.`;

  return null;
}

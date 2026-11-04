export type ClientImportStatus =
  | "analyzing"
  | "analyzed"
  | "analysis_failed"
  | "importing"
  | "completed"
  | "import_failed"
  | "expired";

export type ImportField =
  | "full_name"
  | "cpf"
  | "birth_date"
  | "phone"
  | "email"
  | "gender"
  | "guardian_name"
  | "guardian_cpf"
  | "notes";

export type ImportGender = "female" | "male" | "other";

export type ImportRowStatus = "valid" | "duplicated" | "rejected" | "imported";

export interface ImportColumn {
  index: number;
  header: string;
  field: ImportField | null;
}

export interface ImportProgress {
  processed: number;
  total: number;
}

export interface ImportTotals {
  rows: number;
  valid: number;
  duplicated: number;
  rejected: number;
}

export interface ImportResult {
  imported: number;
  duplicated: number;
  rejected: number;
}

export interface ClientImport {
  id: string;
  status: ClientImportStatus;
  progress: ImportProgress;
  columns: ImportColumn[];
  mapping: Partial<Record<ImportField, number>>;
  default_gender: ImportGender | null;
  totals: ImportTotals | null;
  result: ImportResult | null;
  report_url: string | null;
  created_at: string;
  expires_at: string;
}

export interface ImportProblem {
  column: number | null;
  header: string | null;
  field: ImportField | null;
  value: string | null;
  message: string;
}

export interface ImportRow {
  line: number;
  status: ImportRowStatus;
  values: string[];
  errors: ImportProblem[];
  warnings: ImportProblem[];
}

export const IMPORT_STATUS_LABELS: Record<ClientImportStatus, string> = {
  analyzing: "Analisando o arquivo",
  analyzed: "Prévia pronta para conferir",
  analysis_failed: "A análise do arquivo falhou",
  importing: "Importando os pacientes",
  completed: "Importação concluída",
  import_failed: "A importação parou antes de terminar",
  expired: "Importação vencida",
};

export const IMPORT_FIELD_LABELS: Record<ImportField, string> = {
  full_name: "Nome completo",
  cpf: "CPF",
  birth_date: "Data de nascimento",
  phone: "Telefone",
  email: "E-mail",
  gender: "Gênero",
  guardian_name: "Responsável",
  guardian_cpf: "CPF do responsável",
  notes: "Observações",
};

export const IMPORT_ROW_STATUS_LABELS: Record<ImportRowStatus, string> = {
  valid: "Válida",
  duplicated: "Duplicada",
  rejected: "Recusada",
  imported: "Importada",
};

export function columnHeader(column: ImportColumn): string {
  return column.header || `Coluna ${column.index + 1}`;
}

export function isImportRunning(status: ClientImportStatus): boolean {
  return status === "analyzing" || status === "importing";
}

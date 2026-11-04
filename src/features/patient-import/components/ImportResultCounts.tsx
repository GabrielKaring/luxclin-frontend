import type { ImportResult } from "../lib/clientImport";
import { ImportCounts } from "./ImportCounts";

interface ImportResultCountsProps {
  result: ImportResult;
}

export function ImportResultCounts({ result }: Readonly<ImportResultCountsProps>) {
  return (
    <ImportCounts
      className="grid-cols-1 sm:grid-cols-3"
      items={[
        { label: "Importados", value: result.imported, tone: "text-success-fg" },
        { label: "Já cadastrados", value: result.duplicated, tone: "text-warning-fg" },
        { label: "Recusados", value: result.rejected, tone: "text-danger-fg" },
      ]}
    />
  );
}

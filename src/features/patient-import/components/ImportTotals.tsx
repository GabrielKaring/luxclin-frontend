import type { ImportTotals as ImportTotalsData } from "../lib/clientImport";
import { ImportCounts } from "./ImportCounts";

interface ImportTotalsProps {
  totals: ImportTotalsData;
}

export function ImportTotals({ totals }: Readonly<ImportTotalsProps>) {
  return (
    <ImportCounts
      className="grid-cols-2 sm:grid-cols-4"
      items={[
        { label: "Linhas no arquivo", value: totals.rows, tone: "text-neutral-900" },
        { label: "Válidas", value: totals.valid, tone: "text-success-fg" },
        { label: "Duplicadas", value: totals.duplicated, tone: "text-warning-fg" },
        { label: "Recusadas", value: totals.rejected, tone: "text-danger-fg" },
      ]}
    />
  );
}

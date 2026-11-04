import { cn } from "@/shared/lib/utils";
import type { ImportResult } from "../lib/clientImport";

const rowCount = new Intl.NumberFormat("pt-BR");

interface ImportResultCountsProps {
  result: ImportResult;
}

export function ImportResultCounts({ result }: Readonly<ImportResultCountsProps>) {
  const items = [
    { label: "Importados", value: result.imported, tone: "text-success-fg" },
    { label: "Já cadastrados", value: result.duplicated, tone: "text-warning-fg" },
    { label: "Recusados", value: result.rejected, tone: "text-danger-fg" },
  ];

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-lg bg-neutral-50 px-4 py-3">
          <dt className="text-caption">{item.label}</dt>
          <dd className={cn("text-h3 lux-num", item.tone)}>{rowCount.format(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

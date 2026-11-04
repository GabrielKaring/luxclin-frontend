import { cn } from "@/shared/lib/utils";
import type { ImportTotals as ImportTotalsData } from "../lib/clientImport";

interface ImportTotalsProps {
  totals: ImportTotalsData;
}

export function ImportTotals({ totals }: Readonly<ImportTotalsProps>) {
  const items = [
    { label: "Linhas no arquivo", value: totals.rows, tone: "text-neutral-900" },
    { label: "Válidas", value: totals.valid, tone: "text-success-fg" },
    { label: "Duplicadas", value: totals.duplicated, tone: "text-warning-fg" },
    { label: "Recusadas", value: totals.rejected, tone: "text-danger-fg" },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-lg bg-neutral-50 px-4 py-3">
          <dt className="text-caption">{item.label}</dt>
          <dd className={cn("text-h3 lux-num", item.tone)}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

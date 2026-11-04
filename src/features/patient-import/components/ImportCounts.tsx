import { cn } from "@/shared/lib/utils";

const count = new Intl.NumberFormat("pt-BR");

export interface ImportCountItem {
  label: string;
  value: number;
  tone: string;
}

interface ImportCountsProps {
  items: readonly ImportCountItem[];
  className?: string;
}

export function ImportCounts({ items, className }: Readonly<ImportCountsProps>) {
  return (
    <dl className={cn("grid gap-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-lg bg-neutral-50 px-4 py-3">
          <dt className="text-caption">{item.label}</dt>
          <dd className={cn("text-h3 lux-num", item.tone)}>{count.format(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

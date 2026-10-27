import { cn } from "@/shared/lib/utils";

export function filterChipClass(active: boolean): string {
  return cn(
    "h-9 w-full gap-1.5 rounded-pill border px-3.5 text-body-sm font-medium sm:w-auto",
    "focus:ring-ink focus:ring-offset-canvas",
    active
      ? "border-brand bg-brand-soft text-primary-800"
      : "border-neutral-200 bg-surface text-neutral-800 hover:bg-neutral-50 data-[placeholder]:text-neutral-800",
  );
}

export function filterChipSuffix(count: number | undefined): string {
  return count === undefined ? "" : ` · ${count}`;
}

export function filterChipLabel(label: string, count: number | undefined): string {
  if (count === undefined) return label;

  return `${label}, ${count} ${count === 1 ? "agendamento" : "agendamentos"} no período`;
}

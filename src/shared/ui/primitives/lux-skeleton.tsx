import { cn } from "@/shared/lib/utils";
import { STAT_CARD_FRAME, StatCardRule } from "./lux-stat-card";

interface LuxSkeletonProps {
  className?: string;
}

interface LuxLoadingProps {
  label: string;
  rows?: number;
  className?: string;
}

const ROWS = 4;

export function LuxSkeleton({ className }: Readonly<LuxSkeletonProps>) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-neutral-200", className)} />;
}

export function LuxStatCardSkeleton({ className }: Readonly<LuxSkeletonProps>) {
  return (
    <div aria-hidden className={cn(STAT_CARD_FRAME, className)}>
      <StatCardRule />
      <LuxSkeleton className="h-3 w-24 self-center" />
      <LuxSkeleton className="h-7 w-20" />
      <span />
      <LuxSkeleton className="h-3 w-16 self-center" />
    </div>
  );
}

export function LuxLinesSkeleton({ label, rows = 2, className }: Readonly<LuxLoadingProps>) {
  return (
    <output className={cn("block space-y-3", className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, line) => (
        <LuxSkeleton key={line} className="h-4 w-full" />
      ))}
    </output>
  );
}

export function LuxListSkeleton({ label, rows = ROWS, className }: Readonly<LuxLoadingProps>) {
  return (
    <output className="block">
      <span className="sr-only">{label}</span>
      <div
        className={cn(
          "divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white shadow-sm",
          className,
        )}
      >
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex items-center gap-3 px-4 py-3.5">
            <LuxSkeleton className="size-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <LuxSkeleton className="h-3.5 w-48 max-w-full" />
              <LuxSkeleton className="h-3 w-32 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </output>
  );
}

export function LuxCardGridSkeleton({ label, rows = ROWS, className }: Readonly<LuxLoadingProps>) {
  return (
    <output className="block">
      <span className="sr-only">{label}</span>
      <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
        {Array.from({ length: rows }, (_, card) => (
          <div
            key={card}
            className="space-y-3 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm"
          >
            <LuxSkeleton className="h-4 w-40 max-w-full" />
            <LuxSkeleton className="h-3 w-24 max-w-full" />
            <LuxSkeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    </output>
  );
}

export function LuxTableSkeleton({
  label,
  columns,
  rows = ROWS,
}: Readonly<{ label: string; columns: number; rows?: number }>) {
  return (
    <tr>
      <td colSpan={columns} className="px-4 py-4">
        <output className="block space-y-3">
          <span className="sr-only">{label}</span>
          {Array.from({ length: rows }, (_, row) => (
            <LuxSkeleton key={row} className="h-4 w-full" />
          ))}
        </output>
      </td>
    </tr>
  );
}

import { cn } from "@/shared/lib/utils";
import { STAT_CARD_FRAME, STAT_CARD_HERO } from "./lux-stat-card";
import { CARD_FRAME } from "./card";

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
  return <div aria-hidden className={cn("lux-shimmer rounded-md", className)} />;
}

export function LuxBlockSkeleton({ label, className }: Readonly<Omit<LuxLoadingProps, "rows">>) {
  return (
    <output className="block">
      <span className="sr-only">{label}</span>
      <LuxSkeleton className={className} />
    </output>
  );
}

export function LuxCardSkeleton({ label, rows = 1, className }: Readonly<LuxLoadingProps>) {
  return (
    <output className="block space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, card) => (
        <div key={card} aria-hidden className={cn(CARD_FRAME, "overflow-hidden", className)}>
          <LuxSkeleton className="size-full rounded-none" />
        </div>
      ))}
    </output>
  );
}

export function LuxStatCardSkeleton({
  hero = false,
  className,
}: Readonly<LuxSkeletonProps & { hero?: boolean }>) {
  return (
    <div aria-hidden className={cn(STAT_CARD_FRAME, hero && STAT_CARD_HERO, className)}>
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
        className={cn(CARD_FRAME, "divide-y divide-neutral-100", className)}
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
          <div key={card} className={cn(CARD_FRAME, "space-y-3 p-5")}>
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

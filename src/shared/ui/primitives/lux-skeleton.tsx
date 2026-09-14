import { cn } from "@/shared/lib/utils";
import { STAT_CARD_FRAME, StatCardRule } from "./lux-stat-card";

interface LuxSkeletonProps {
  className?: string;
}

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

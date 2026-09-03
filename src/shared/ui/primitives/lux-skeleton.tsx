import { cn } from "@/shared/lib/utils";

interface LuxSkeletonProps {
  className?: string;
}

export function LuxSkeleton({ className }: Readonly<LuxSkeletonProps>) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-neutral-200", className)} />;
}

export function LuxStatCardSkeleton({ className }: Readonly<LuxSkeletonProps>) {
  return <LuxSkeleton className={cn("h-[92px]", className)} />;
}

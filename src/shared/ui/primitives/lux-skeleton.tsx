import { cn } from "@/shared/lib/utils";

interface LuxSkeletonProps {
  className?: string;
}

export function LuxSkeleton({ className }: Readonly<LuxSkeletonProps>) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-neutral-200", className)} />;
}

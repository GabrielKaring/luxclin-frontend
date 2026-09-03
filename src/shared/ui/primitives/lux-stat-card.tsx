import { ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";

interface LuxStatCardProps {
  label: string;
  value: React.ReactNode;
  delta?: string;
  deltaDir?: "up" | "down";
  sub?: string;
  action?: React.ReactNode;
}

export function LuxStatCard({
  label,
  value,
  delta,
  deltaDir = "up",
  sub,
  action,
}: Readonly<LuxStatCardProps>) {
  const positive = deltaDir === "up";
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 px-5 shadow-sm">
      <div className="text-h3 mb-2">{label}</div>
      <div className="flex items-baseline gap-2.5">
        <span className="lux-num text-[26px] font-bold tracking-[-0.02em]">{value}</span>
        {delta != null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-xs font-semibold",
              positive ? "text-accent-600" : "text-danger-fg",
            )}
          >
            {positive ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
            {delta}
          </span>
        )}
      </div>
      {sub && <div className="text-caption mt-1.5">{sub}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

import { ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME } from "./card";

export const STAT_CARD_FRAME = cn(
  CARD_FRAME,
  "relative grid grid-rows-[32px_auto_20px_auto] content-start gap-y-2 overflow-hidden py-4 px-5",
);

export function StatCardRule() {
  return (
    <span
      aria-hidden
      className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-primary-600 to-primary-200"
    />
  );
}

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
    <div className={STAT_CARD_FRAME}>
      <StatCardRule />
      <div className="text-h3 line-clamp-2">{label}</div>
      <div className="lux-num text-stat">{value}</div>
      <div className="flex items-center">
        {delta != null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-caption font-bold",
              positive ? "bg-success-bg text-success-fg" : "bg-danger-bg text-danger-fg",
            )}
          >
            {positive ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
            {delta}
          </span>
        )}
      </div>
      <div className="text-caption">{sub}</div>
      {action && <div>{action}</div>}
    </div>
  );
}

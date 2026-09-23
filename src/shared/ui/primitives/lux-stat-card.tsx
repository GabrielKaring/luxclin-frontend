import { ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME } from "./card";

export const STAT_CARD_FRAME = cn(
  CARD_FRAME,
  "relative flex flex-col content-start gap-y-2 overflow-hidden py-4 px-5",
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
  lowerIsBetter?: boolean;
  sub?: string;
  action?: React.ReactNode;
}

export function LuxStatCard({
  label,
  value,
  delta,
  deltaDir = "up",
  lowerIsBetter = false,
  sub,
  action,
}: Readonly<LuxStatCardProps>) {
  const rising = deltaDir === "up";
  const positive = rising !== lowerIsBetter;
  const isPlainValue = typeof value === "string" || typeof value === "number";
  return (
    <div className={STAT_CARD_FRAME}>
      <StatCardRule />
      <div className="text-h3 line-clamp-2 min-h-8">{label}</div>
      {isPlainValue ? (
        <div className="lux-num text-stat">{value}</div>
      ) : (
        <div className="flex min-h-9 items-center">{value}</div>
      )}
      {delta != null && (
        <div className="flex items-center">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-caption font-bold",
              positive ? "bg-success-bg text-success-fg" : "bg-danger-bg text-danger-fg",
            )}
          >
            {rising ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
            {delta}
          </span>
        </div>
      )}
      {sub && <div className="text-caption">{sub}</div>}
      {action && <div>{action}</div>}
    </div>
  );
}

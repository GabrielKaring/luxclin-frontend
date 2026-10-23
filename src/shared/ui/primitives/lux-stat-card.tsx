import { ArrowUp, ArrowDown } from "lucide-react";
import { statFit } from "@/shared/lib/stat-fit";
import { cn } from "@/shared/lib/utils";
import { CARD_CLICKABLE, CARD_FRAME, CARD_HERO, type CardVariant } from "./card";

export const STAT_CARD_FRAME = cn(
  CARD_FRAME,
  "@container flex min-w-0 flex-col content-start gap-y-2 py-4 px-5",
);

export const STAT_CARD_HERO = cn(CARD_HERO, "gap-y-3 p-6");

interface LuxStatCardContent {
  label: string;
  value: React.ReactNode;
  delta?: string;
  deltaDir?: "up" | "down";
  lowerIsBetter?: boolean;
  sub?: string;
  action?: React.ReactNode;
}

type LuxStatCardProps = LuxStatCardContent & CardVariant;

export function LuxStatCard({
  label,
  value,
  delta,
  deltaDir = "up",
  lowerIsBetter = false,
  sub,
  action,
  hero = false,
  clickable = false,
}: Readonly<LuxStatCardProps>) {
  const rising = deltaDir === "up";
  const positive = rising !== lowerIsBetter;
  const isPlainValue = typeof value === "string" || typeof value === "number";
  return (
    <div
      className={cn(STAT_CARD_FRAME, hero && STAT_CARD_HERO, clickable && CARD_CLICKABLE)}
    >
      <div className="text-h3 line-clamp-2 min-h-8">{label}</div>
      {isPlainValue ? (
        <div
          className="lux-num text-stat wrap-anywhere"
          style={{ "--stat-fit": statFit(String(value)) } as React.CSSProperties}
        >
          {value}
        </div>
      ) : (
        <div className={cn("flex min-h-9 items-center", hero && "text-stat")}>{value}</div>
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

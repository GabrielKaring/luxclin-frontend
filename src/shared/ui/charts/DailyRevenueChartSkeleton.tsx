import { LuxSkeleton } from "../primitives/lux-skeleton";
import { CHART_FRAME } from "./chart-frame";
import { CARD_FRAME } from "../primitives/card";
import { cn } from "@/shared/lib/utils";

export function DailyRevenueChartSkeleton() {
  return (
    <output className={cn(CARD_FRAME, "block space-y-3 p-5")}>
      <span className="sr-only">Carregando o faturamento por dia</span>
      <div>
        <div className="text-h2">
          <LuxSkeleton className="h-[1.4em] w-52" />
        </div>
        <div className="text-body-sm">
          <LuxSkeleton className="h-[1.5em] w-72 max-w-full" />
        </div>
      </div>
      <LuxSkeleton className={CHART_FRAME} />
    </output>
  );
}

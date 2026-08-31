import { LuxSkeleton } from "../primitives/lux-skeleton";
import { DAILY_REVENUE_FRAME } from "./daily-revenue-frame";

export function DailyRevenueChartSkeleton() {
  return (
    <section className="space-y-3 rounded-md border p-5" role="status">
      <span className="sr-only">Carregando o faturamento por dia</span>
      <div>
        <h3 className="text-h2">
          <LuxSkeleton className="h-[1.4em] w-52" />
        </h3>
        <p className="text-body-sm">
          <LuxSkeleton className="h-[1.5em] w-72 max-w-full" />
        </p>
      </div>
      <LuxSkeleton className={DAILY_REVENUE_FRAME} />
    </section>
  );
}

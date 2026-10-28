"use client";

import { cn } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import { CARD_FRAME, LuxSkeleton, LuxStatCardSkeleton } from "@/shared/ui";
import { CHART_FRAME } from "@/shared/ui/charts/chart-frame";
import { AGENDA_AND_CHART_GRID, ClinicKpiTop, KPI_MORE_GRID } from "./ClinicKpiLayout";

const SUPPORT_CARDS = [0, 1, 2];
const MORE_FINANCIAL_CARDS = 2;
const MORE_OPERATIONAL_CARDS = 2;
const ROWS = [0, 1, 2];

interface ClinicPanelSkeletonProps {
  usesCommission: boolean;
}

function UpcomingSkeleton() {
  return (
    <div className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <LuxSkeleton className="h-6 w-52" />
      <div className="flex flex-col gap-2">
        {ROWS.map((row) => (
          <LuxSkeleton key={row} className="h-18.5" />
        ))}
      </div>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <LuxSkeleton className="h-6 w-52" />
      <LuxSkeleton className="h-5 w-72 max-w-full" />
      <LuxSkeleton className={CHART_FRAME} />
    </div>
  );
}

export function ClinicPanelSkeleton({ usesCommission }: Readonly<ClinicPanelSkeletonProps>) {
  const showsFinancial = useCan("financial.view-reports");
  const showsAgenda = useCan("appointments.view-all");
  const commissionCards = usesCommission ? 1 : 0;
  const financialCards = showsFinancial ? MORE_FINANCIAL_CARDS + commissionCards : 0;
  const moreCards = MORE_OPERATIONAL_CARDS + financialCards;

  return (
    <output className="block">
      <span className="sr-only">Carregando indicadores</span>
      <div aria-hidden className="space-y-6">
        <ClinicKpiTop hero={<LuxStatCardSkeleton hero />}>
          {SUPPORT_CARDS.map((card) => (
            <LuxStatCardSkeleton key={card} />
          ))}
        </ClinicKpiTop>
        {(showsAgenda || showsFinancial) && (
          <div className={showsFinancial && showsAgenda ? AGENDA_AND_CHART_GRID : "space-y-6"}>
            {showsAgenda && <UpcomingSkeleton />}
            {showsFinancial && <ChartSkeleton />}
          </div>
        )}
        <div className="space-y-3">
          <p className="text-h2">Outros indicadores</p>
          <div className={KPI_MORE_GRID}>
            {Array.from({ length: moreCards }, (_, card) => (
              <LuxStatCardSkeleton key={card} />
            ))}
          </div>
        </div>
      </div>
    </output>
  );
}

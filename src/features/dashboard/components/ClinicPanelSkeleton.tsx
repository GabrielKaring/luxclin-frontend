"use client";

import { useCan } from "@/shared/providers/permissions-provider";
import { LuxSkeleton, LuxStatCardSkeleton } from "@/shared/ui";

const OPERATIONAL_CARDS = 4;
const FINANCIAL_CARDS = 2;
const ROWS = [0, 1, 2];

interface ClinicPanelSkeletonProps {
  usesCommission: boolean;
}

export function ClinicPanelSkeleton({ usesCommission }: Readonly<ClinicPanelSkeletonProps>) {
  const showsFinancial = useCan("financial.view-reports");
  const commissionCard = usesCommission ? 1 : 0;
  const financial = showsFinancial ? FINANCIAL_CARDS + commissionCard : 0;
  const cards = OPERATIONAL_CARDS + financial;

  return (
    <output className="block">
      <span className="sr-only">Carregando indicadores</span>
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: cards }, (_, card) => (
            <LuxStatCardSkeleton key={card} />
          ))}
        </div>
        <div>
          <LuxSkeleton className="mb-3 h-6 w-52" />
          <div className="flex flex-col gap-2">
            {ROWS.map((row) => (
              <LuxSkeleton key={row} className="h-18.5" />
            ))}
          </div>
        </div>
      </div>
    </output>
  );
}

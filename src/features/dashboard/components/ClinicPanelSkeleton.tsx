import { LuxStatCardSkeleton } from "@/shared/ui";

const OPERATIONAL_CARDS = 4;
const FINANCIAL_CARDS = 2;

interface ClinicPanelSkeletonProps {
  usesCommission: boolean;
}

export function ClinicPanelSkeleton({ usesCommission }: Readonly<ClinicPanelSkeletonProps>) {
  const cards = OPERATIONAL_CARDS + FINANCIAL_CARDS + (usesCommission ? 1 : 0);

  return (
    <div role="status">
      <span className="sr-only">Carregando indicadores</span>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }, (_, card) => (
          <LuxStatCardSkeleton key={card} />
        ))}
      </div>
    </div>
  );
}

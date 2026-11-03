"use client";

import { useCommissionsSummary } from "../hooks/useCommissions";
import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { usePreviousSummary } from "../hooks/usePreviousSummary";
import { useProfessionalName } from "../hooks/useProfessionalName";
import { isAccessDenied } from "@/shared/lib/http-error";
import { ClosePeriodNote } from "./ClosePeriodAction";
import { ManagerSummary } from "./ManagerSummary";

interface ManagerPanelProps {
  period: string;
  professionalId: string;
}

export function ManagerPanel({ period, professionalId }: Readonly<ManagerPanelProps>) {
  const { data, isError, error, isFetching, refetch } = useFinancialSummary(period, professionalId);
  const totals = useCommissionsSummary(period);
  const previous = usePreviousSummary(period, professionalId);
  const professionalName = useProfessionalName(professionalId);

  if (isError && isAccessDenied(error)) return null;

  return (
    <div className="space-y-4">
      <ManagerSummary
        summary={data}
        previous={previous}
        period={period}
        isError={isError}
        error={error}
        isFetching={isFetching}
        onRetry={refetch}
        usesCommission
        showCommissionRate
        filtered={Boolean(professionalId)}
        professionalName={professionalName}
      />
      <ClosePeriodNote period={period} totals={totals} filtered={Boolean(professionalId)} />
    </div>
  );
}

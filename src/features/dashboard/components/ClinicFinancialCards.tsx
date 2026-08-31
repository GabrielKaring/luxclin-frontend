"use client";

import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { isForbidden } from "@/shared/lib/financial/errors";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { DASHBOARD_STALE_TIME } from "../lib/cache";

const EMPTY = "—";

interface ClinicFinancialCardsProps {
  date: string;
  period: string;
  usesCommission: boolean;
}

export function ClinicFinancialCards({
  date,
  period,
  usesCommission,
}: Readonly<ClinicFinancialCardsProps>) {
  const summary = useFinancialSummary(period, "", DASHBOARD_STALE_TIME);
  const daily = useRevenueDaily(period, "", DASHBOARD_STALE_TIME);

  if (summary.isPending || daily.isPending) {
    return (
      <>
        <LuxStatCardSkeleton />
        <LuxStatCardSkeleton />
        {usesCommission && <LuxStatCardSkeleton />}
      </>
    );
  }

  if (isForbidden(summary.error) || isForbidden(daily.error)) return null;

  const amount = (value: number | undefined) =>
    value === undefined ? EMPTY : formatCurrency(value);

  const dayRevenue = daily.data
    ? (daily.data.find((point) => point.date === date)?.revenue ?? 0)
    : undefined;

  return (
    <>
      <LuxStatCard label="Faturamento do dia" value={amount(dayRevenue)} sub={formatDate(date)} />
      <LuxStatCard
        label="Faturamento mensal"
        value={amount(summary.data?.gross_revenue)}
        sub={formatPeriod(period)}
      />
      {usesCommission && (
        <LuxStatCard
          label="Total de comissões"
          value={amount(summary.data?.total_commissions)}
          sub={formatPeriod(period)}
        />
      )}
    </>
  );
}

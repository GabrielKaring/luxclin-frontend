"use client";

import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { isForbidden } from "@/shared/lib/financial/errors";
import { isUserRetryable } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { Button, LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { DASHBOARD_STALE_TIME } from "../lib/cache";

const EMPTY = "—";
const FAILED_SUB = "Não foi possível carregar";

interface ClinicFinancialCardsProps {
  date: string;
  period: string;
  usesCommission: boolean;
  showsFinancial: boolean;
}

interface SourceState {
  failed: boolean;
  isFetching: boolean;
  canRetry: boolean;
  retry: () => void;
}

export function ClinicFinancialCards({
  date,
  period,
  usesCommission,
  showsFinancial,
}: Readonly<ClinicFinancialCardsProps>) {
  const summary = useFinancialSummary(period, "", DASHBOARD_STALE_TIME);
  const daily = useRevenueDaily(period, "", DASHBOARD_STALE_TIME);

  if (summary.isPending || daily.isPending) {
    if (!showsFinancial) return null;

    return (
      <>
        <LuxStatCardSkeleton />
        <LuxStatCardSkeleton />
        {usesCommission && <LuxStatCardSkeleton />}
      </>
    );
  }

  if (isForbidden(summary.error) || isForbidden(daily.error)) return null;

  const monthly: SourceState = {
    failed: Boolean(summary.error) && !summary.data,
    isFetching: summary.isFetching,
    canRetry: isUserRetryable(summary.error),
    retry: () => summary.refetch(),
  };

  const day: SourceState = {
    failed: Boolean(daily.error) && !daily.data,
    isFetching: daily.isFetching,
    canRetry: isUserRetryable(daily.error),
    retry: () => daily.refetch(),
  };

  const retryAction = (source: SourceState) =>
    source.failed && source.canRetry ? (
      <Button variant="outline" size="sm" disabled={source.isFetching} onClick={source.retry}>
        {source.isFetching ? "Carregando..." : "Tentar de novo"}
      </Button>
    ) : undefined;

  const card = (
    source: SourceState,
    value: number | undefined,
    sub: string,
    withRetry = true,
  ) => ({
    value: source.failed || value === undefined ? EMPTY : formatCurrency(value),
    sub: source.failed ? FAILED_SUB : sub,
    action: withRetry ? retryAction(source) : undefined,
  });

  const dayRevenue = daily.data?.find((point) => point.date === date)?.revenue;

  return (
    <>
      <LuxStatCard
        label="Faturamento do dia"
        {...card(day, dayRevenue, formatDate(date), false)}
      />
      <LuxStatCard
        label="Faturamento mensal"
        {...card(monthly, summary.data?.gross_revenue, formatPeriod(period))}
      />
      {usesCommission && (
        <LuxStatCard
          label="Total de comissões"
          {...card(monthly, summary.data?.total_commissions, formatPeriod(period), false)}
        />
      )}
    </>
  );
}

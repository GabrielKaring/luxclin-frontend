"use client";

import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { isForbidden } from "@/shared/lib/financial/errors";
import { isUserRetryable, throttleSeconds } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatWait } from "@/shared/lib/throttle";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { LuxRetryButton, LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import type { Delta } from "@/shared/lib/delta";

const EMPTY = "—";
const FAILED_SUB = "Não foi possível carregar";

function failedSub(waitSeconds: number | undefined): string {
  return waitSeconds === undefined ? FAILED_SUB : `Falhou. Aguarde ${formatWait(waitSeconds)}`;
}

interface ClinicFinancialCardsProps {
  date: string;
  period: string;
  dayDelta?: Delta;
  usesCommission: boolean;
  showsFinancial: boolean;
}

interface SourceState {
  failed: boolean;
  isFetching: boolean;
  canRetry: boolean;
  waitSeconds: number | undefined;
  retry: () => void;
}

export function ClinicFinancialCards({
  date,
  period,
  dayDelta,
  usesCommission,
  showsFinancial,
}: Readonly<ClinicFinancialCardsProps>) {
  const summary = useFinancialSummary(period, "", { staleTime: DASHBOARD_STALE_TIME });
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
    waitSeconds: throttleSeconds(summary.error),
    retry: () => summary.refetch(),
  };

  const day: SourceState = {
    failed: Boolean(daily.error) && !daily.data,
    isFetching: daily.isFetching,
    canRetry: isUserRetryable(daily.error),
    waitSeconds: throttleSeconds(daily.error),
    retry: () => daily.refetch(),
  };

  const retryAction = (source: SourceState) =>
    source.failed && source.canRetry ? (
      <LuxRetryButton size="sm" isFetching={source.isFetching} onRetry={source.retry} />
    ) : undefined;

  const card = (
    source: SourceState,
    value: number | undefined,
    sub: string,
    withRetry = true,
  ) => ({
    value: source.failed || value === undefined ? EMPTY : formatCurrency(value),
    sub: source.failed ? failedSub(source.waitSeconds) : sub,
    action: withRetry ? retryAction(source) : undefined,
  });

  const dayRevenue = daily.data?.find((point) => point.date === date)?.revenue;
  const shownDayDelta = day.failed ? undefined : dayDelta;

  return (
    <>
      <LuxStatCard
        label="Faturamento do dia"
        {...card(day, dayRevenue, formatDate(date), false)}
        delta={shownDayDelta?.label}
        deltaDir={shownDayDelta?.dir}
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

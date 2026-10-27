"use client";

import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import type { Delta } from "@/shared/lib/delta";
import { isAccessDenied, isUserRetryable, throttleSeconds } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatWait } from "@/shared/lib/throttle";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import type { KpiContent } from "../lib/kpis";

const EMPTY = "—";
const FAILED_SUB = "Não foi possível carregar";

export interface FinancialKpi extends KpiContent {
  retry?: { isFetching: boolean; onRetry: () => void };
}

export type FinancialKpis =
  | { status: "pending" }
  | { status: "denied" }
  | { status: "ready"; day: FinancialKpi; monthly: FinancialKpi; commissions?: FinancialKpi };

interface FinancialKpisOptions {
  date: string;
  period: string;
  dayDelta?: Delta;
  usesCommission: boolean;
}

interface SourceQuery {
  data: unknown;
  error: unknown;
  isFetching: boolean;
  refetch: () => unknown;
}

function failedSub(waitSeconds: number | undefined): string {
  return waitSeconds === undefined ? FAILED_SUB : `Falhou. Aguarde ${formatWait(waitSeconds)}`;
}

function hasFailed(source: SourceQuery): boolean {
  return Boolean(source.error) && !source.data;
}

function kpiFrom(
  source: SourceQuery,
  label: string,
  amount: number | undefined,
  sub: string,
  withRetry: boolean,
): FinancialKpi {
  const failed = hasFailed(source);
  const retry =
    withRetry && failed && isUserRetryable(source.error)
      ? { isFetching: source.isFetching, onRetry: () => source.refetch() }
      : undefined;

  return {
    label,
    value: failed || amount === undefined ? EMPTY : formatCurrency(amount),
    sub: failed ? failedSub(throttleSeconds(source.error)) : sub,
    retry,
  };
}

export function useFinancialKpis({
  date,
  period,
  dayDelta,
  usesCommission,
}: FinancialKpisOptions): FinancialKpis {
  const summary = useFinancialSummary(period, "", { staleTime: DASHBOARD_STALE_TIME });
  const daily = useRevenueDaily(period, "", DASHBOARD_STALE_TIME);

  if (summary.isPending || daily.isPending) return { status: "pending" };

  if (isAccessDenied(summary.error) || isAccessDenied(daily.error)) return { status: "denied" };

  const month = formatPeriod(period);
  const day = kpiFrom(
    daily,
    "Faturamento do dia",
    daily.data?.find((point) => point.date === date)?.revenue,
    formatDate(date),
    false,
  );
  const shownDayDelta = hasFailed(daily) ? undefined : dayDelta;

  return {
    status: "ready",
    day: { ...day, delta: shownDayDelta?.label, deltaDir: shownDayDelta?.dir },
    monthly: kpiFrom(summary, "Faturamento mensal", summary.data?.gross_revenue, month, true),
    commissions: usesCommission
      ? kpiFrom(summary, "Total de comissões", summary.data?.total_commissions, month, false)
      : undefined,
  };
}

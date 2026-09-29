"use client";

import { AlertTriangle } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { formatPeriod } from "@/shared/lib/period";
import { LuxRetryButton, LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import type { TeamMetrics } from "../hooks/useTeamMetrics";
import { formatMoney, monthDelta, NO_VALUE, teamTotals, type TeamTotals } from "../lib/metrics";

interface ProfessionalsIndicatorsProps {
  metrics: TeamMetrics;
  usesCommission: boolean;
}

interface Indicator {
  label: string;
  value: (totals: TeamTotals) => number | null;
  format: (value: number | null) => string;
}

const SESSIONS: Indicator = {
  label: "Sessões no mês",
  value: (totals) => totals.sessions,
  format: (value) => (value === null ? NO_VALUE : String(value)),
};

const REVENUE: Indicator = {
  label: "Receita gerada",
  value: (totals) => totals.revenue,
  format: formatMoney,
};

const COMMISSIONS: Indicator = {
  label: "Repasse no mês",
  value: (totals) => totals.commissions,
  format: formatMoney,
};

const TICKET: Indicator = {
  label: "Ticket médio",
  value: (totals) => totals.ticket,
  format: formatMoney,
};

export function ProfessionalsIndicators({
  metrics,
  usesCommission,
}: Readonly<ProfessionalsIndicatorsProps>) {
  const { period, current, previous } = metrics;
  const indicators = usesCommission
    ? [SESSIONS, REVENUE, COMMISSIONS, TICKET]
    : [SESSIONS, REVENUE, TICKET];
  const grid = cn("grid gap-4 sm:grid-cols-2", usesCommission ? "lg:grid-cols-4" : "lg:grid-cols-3");

  if (current.isPending) {
    return (
      <output className={grid}>
        <span className="sr-only">Carregando indicadores</span>
        {indicators.map((indicator) => (
          <LuxStatCardSkeleton key={indicator.label} />
        ))}
      </output>
    );
  }

  const totals = current.data ? teamTotals(current.data) : null;
  const previousTotals = previous.data ? teamTotals(previous.data) : null;

  return (
    <div className="space-y-3">
      {current.isError && (
        <div
          role="status"
          className="text-body-sm flex flex-wrap items-center gap-3 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"
        >
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1">
            Indicadores indisponíveis. Os números do mês não puderam ser carregados.
          </span>
          <LuxRetryButton size="sm" isFetching={current.isFetching} onRetry={current.refetch} />
        </div>
      )}
      <div className={grid}>
        {indicators.map((indicator) => {
          const value = totals ? indicator.value(totals) : null;
          const delta = previousTotals
            ? monthDelta(value, indicator.value(previousTotals))
            : undefined;

          return (
            <LuxStatCard
              key={indicator.label}
              label={indicator.label}
              value={indicator.format(value)}
              delta={delta?.label}
              deltaDir={delta?.dir}
              sub={formatPeriod(period)}
            />
          );
        })}
      </div>
    </div>
  );
}

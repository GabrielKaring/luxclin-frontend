"use client";

import { isUserRetryable, throttleMessage } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { FinancialSummary } from "@/shared/types/financial";
import {
  LuxBlockSkeleton,
  LuxLoadFailed,
  LuxRefreshFailed,
  LuxRetryButton,
  LuxStatCard,
} from "@/shared/ui";
import type { PreviousSummary } from "../hooks/usePreviousSummary";
import {
  commissionRate,
  commissionRateDelta,
  formatCommissionRate,
  grossRevenueDelta,
} from "../lib/comparison";

const LOADING = <LuxBlockSkeleton label="Carregando" className="h-7 w-24" />;

function fallbackMessage(usesCommission: boolean): string {
  return usesCommission
    ? "Os números do período não puderam ser lidos. O extrato abaixo continua disponível."
    : "Os números do período não puderam ser lidos. Escolha outro mês ou recarregue a página.";
}

function heading(filtered: boolean, professionalName?: string): string {
  if (!filtered) return "Resumo da clínica";

  return professionalName ? `Resumo de ${professionalName}` : "Resumo do profissional selecionado";
}

function subtitle(period: string, usesCommission: boolean, filtered: boolean): string {
  const month = formatPeriod(period);

  if (filtered) {
    return usesCommission
      ? `Consolidado de ${month}, somando apenas os atendimentos deste profissional.`
      : `Faturamento de ${month}, somando os atendimentos concluídos deste profissional.`;
  }

  return usesCommission
    ? `Consolidado de ${month}, somando todos os profissionais.`
    : `Faturamento de ${month}, somando os atendimentos concluídos.`;
}

interface ManagerSummaryProps {
  summary?: FinancialSummary;
  previous?: PreviousSummary;
  period: string;
  isError: boolean;
  error?: unknown;
  isFetching: boolean;
  onRetry: () => void;
  usesCommission: boolean;
  showCommissionRate?: boolean;
  filtered?: boolean;
  professionalName?: string;
}

function comparisonOf(summary?: FinancialSummary, previous?: PreviousSummary) {
  if (!summary || !previous) return undefined;

  return {
    gross: grossRevenueDelta(summary, previous.summary),
    rate: commissionRateDelta(summary, previous.summary),
    sub: `vs. ${formatPeriod(previous.period)}`,
  };
}

export function ManagerSummary({
  summary,
  previous,
  period,
  isError,
  error,
  isFetching,
  onRetry,
  usesCommission,
  showCommissionRate = false,
  filtered = false,
  professionalName,
}: Readonly<ManagerSummaryProps>) {
  const retry = isUserRetryable(error) ? (
    <LuxRetryButton isFetching={isFetching} onRetry={onRetry} />
  ) : undefined;

  if (isError && !summary) {
    return (
      <LuxLoadFailed
        title={
          filtered
            ? "Não foi possível carregar o resumo do profissional"
            : "Não foi possível carregar o resumo da clínica"
        }
        message={throttleMessage(error) ?? fallbackMessage(usesCommission)}
        action={retry}
      />
    );
  }

  const value = (amount: number | undefined) =>
    amount === undefined ? LOADING : formatCurrency(amount);
  const comparison = comparisonOf(summary, previous);
  const wideColumns = showCommissionRate ? "2xl:grid-cols-6" : "2xl:grid-cols-5";

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-h2">{heading(filtered, professionalName)}</h2>
        <p className="text-sm text-neutral-600">
          {subtitle(period, usesCommission, filtered)}
        </p>
      </div>

      <LuxRefreshFailed
        failed={isError}
        message="Não foi possível atualizar o resumo do período. Você está vendo os últimos dados carregados."
        detail={throttleMessage(error)}
        action={retry}
      />

      <div
        className={cn(
          "grid gap-4",
          usesCommission ? cn("sm:grid-cols-2 lg:grid-cols-3", wideColumns) : "sm:max-w-xs",
        )}
      >
        <LuxStatCard
          label="Faturamento bruto"
          value={value(summary?.gross_revenue)}
          delta={comparison?.gross?.label}
          deltaDir={comparison?.gross?.dir}
          sub={comparison?.gross && comparison.sub}
        />
        {usesCommission && (
          <>
            <LuxStatCard label="Comissões do período" value={value(summary?.total_commissions)} />
            {showCommissionRate && (
              <LuxStatCard
                label="Comissão média"
                value={summary ? formatCommissionRate(commissionRate(summary)) : LOADING}
                delta={comparison?.rate?.label}
                deltaDir={comparison?.rate?.dir}
                sub={comparison?.rate && comparison.sub}
              />
            )}
            <LuxStatCard
              label="Comissões pagas"
              value={value(summary?.paid_commissions)}
              sub="parte do total do período"
            />
            <LuxStatCard
              label="Comissões em aberto"
              value={value(summary?.open_commissions)}
              sub="restante do total do período"
            />
            <LuxStatCard label="Resultado líquido" value={value(summary?.net_profit)} />
          </>
        )}
      </div>
    </section>
  );
}

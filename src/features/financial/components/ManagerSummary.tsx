"use client";

import { throttleMessage } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { FinancialSummary } from "@/shared/types/financial";
import { LuxLoadFailed, LuxStatCard } from "@/shared/ui";

const EMPTY = "—";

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
  period: string;
  isError: boolean;
  error?: unknown;
  usesCommission: boolean;
  filtered?: boolean;
  professionalName?: string;
}

export function ManagerSummary({
  summary,
  period,
  isError,
  error,
  usesCommission,
  filtered = false,
  professionalName,
}: Readonly<ManagerSummaryProps>) {
  if (isError) {
    return (
      <LuxLoadFailed
        title={
          filtered
            ? "Não foi possível carregar o resumo do profissional"
            : "Não foi possível carregar o resumo da clínica"
        }
        message={throttleMessage(error) ?? fallbackMessage(usesCommission)}
      />
    );
  }

  const value = (amount: number | undefined) =>
    amount === undefined ? EMPTY : formatCurrency(amount);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{heading(filtered, professionalName)}</h2>
        <p className="text-sm text-muted-foreground">
          {subtitle(period, usesCommission, filtered)}
        </p>
      </div>

      <div
        className={cn(
          "grid gap-4",
          usesCommission ? "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5" : "sm:max-w-xs",
        )}
      >
        <LuxStatCard label="Faturamento bruto" value={value(summary?.gross_revenue)} />
        {usesCommission && (
          <>
            <LuxStatCard label="Comissões do período" value={value(summary?.total_commissions)} />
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

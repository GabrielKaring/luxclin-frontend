"use client";

import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { FinancialSummary } from "@/shared/types/financial";
import { LuxLoadFailed, LuxStatCard } from "@/shared/ui";

const EMPTY = "-";

interface ManagerSummaryProps {
  summary?: FinancialSummary;
  period: string;
  isError: boolean;
}

export function ManagerSummary({ summary, period, isError }: Readonly<ManagerSummaryProps>) {
  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar o resumo da clínica"
        message="Os números do período não puderam ser lidos. O extrato abaixo continua disponível."
      />
    );
  }

  const value = (amount: number | undefined) =>
    amount === undefined ? EMPTY : formatCurrency(amount);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Resumo da clínica</h2>
        <p className="text-sm text-muted-foreground">
          Consolidado de {formatPeriod(period)}, somando todos os profissionais.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <LuxStatCard label="Faturamento bruto" value={value(summary?.gross_revenue)} />
        <LuxStatCard label="Comissões do período" value={value(summary?.total_commissions)} />
        <LuxStatCard label="Resultado líquido" value={value(summary?.net_profit)} />
      </div>
    </section>
  );
}

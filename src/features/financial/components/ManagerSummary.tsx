"use client";

import { formatPeriod } from "@/shared/lib/period";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { FinancialSummary } from "@/shared/types/financial";
import { LuxLoadFailed, LuxStatCard } from "@/shared/ui";

const EMPTY = "—";

interface ManagerSummaryProps {
  summary?: FinancialSummary;
  period: string;
  isError: boolean;
  usesCommission: boolean;
}

export function ManagerSummary({
  summary,
  period,
  isError,
  usesCommission,
}: Readonly<ManagerSummaryProps>) {
  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar o resumo da clínica"
        message={
          usesCommission
            ? "Os números do período não puderam ser lidos. O extrato abaixo continua disponível."
            : "Os números do período não puderam ser lidos. Escolha outro mês ou recarregue a página."
        }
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
          {usesCommission
            ? `Consolidado de ${formatPeriod(period)}, somando todos os profissionais.`
            : `Faturamento de ${formatPeriod(period)}, somando os atendimentos concluídos.`}
        </p>
      </div>

      <div className={cn("grid gap-4", usesCommission ? "sm:grid-cols-3" : "sm:max-w-xs")}>
        <LuxStatCard label="Faturamento bruto" value={value(summary?.gross_revenue)} />
        {usesCommission && (
          <>
            <LuxStatCard label="Comissões do período" value={value(summary?.total_commissions)} />
            <LuxStatCard label="Resultado líquido" value={value(summary?.net_profit)} />
          </>
        )}
      </div>
    </section>
  );
}

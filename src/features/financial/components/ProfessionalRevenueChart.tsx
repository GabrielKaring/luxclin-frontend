"use client";

import { Users } from "lucide-react";
import { useRevenueByProfessional } from "@/shared/hooks/useRevenueByProfessional";
import { isAccessDenied } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { ProfessionalRevenue } from "@/shared/types/financial";
import { LuxEmptyState } from "@/shared/ui";
import { FinancialChartCard } from "./FinancialChartCard";

function subtitleOf(period: string, filtered: boolean): string {
  const base = `Faturamento bruto de cada profissional em ${formatPeriod(period)}.`;

  return filtered ? `${base} Mostra a equipe inteira e não segue o filtro de profissional.` : base;
}

function nameOf(row: ProfessionalRevenue): string {
  return row.is_deleted ? `${row.name} (desligado)` : row.name;
}

function share(part: number, whole: number): string {
  return whole <= 0 ? "0%" : `${Math.min(100, (part / whole) * 100)}%`;
}

interface ProfessionalRevenueChartProps {
  period: string;
  professionalId: string;
}

export function ProfessionalRevenueChart({
  period,
  professionalId,
}: Readonly<ProfessionalRevenueChartProps>) {
  const { data, isPending, isError, error, refetch } = useRevenueByProfessional(period);

  if (isError && isAccessDenied(error)) return null;

  const withCommissions = data?.some((row) => row.commissions !== null) ?? false;

  return (
    <FinancialChartCard
      title="Repartição por profissional"
      subtitle={subtitleOf(period, Boolean(professionalId))}
      errorTitle="Não foi possível carregar a repartição por profissional"
      isPending={isPending}
      isError={isError}
      error={error}
      onRetry={() => refetch()}
    >
      {data && <Split rows={data} period={period} withCommissions={withCommissions} />}
    </FinancialChartCard>
  );
}

interface SplitProps {
  rows: ProfessionalRevenue[];
  period: string;
  withCommissions: boolean;
}

function Split({ rows, period, withCommissions }: Readonly<SplitProps>) {
  if (rows.length === 0) {
    return (
      <LuxEmptyState
        icon={<Users className="size-6" />}
        title="Nenhuma receita no período"
        message={`Nenhum profissional concluiu atendimento em ${formatPeriod(period)}.`}
      />
    );
  }

  const max = Math.max(...rows.map((row) => row.gross_revenue));

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto">
      {withCommissions && (
        <div aria-hidden className="flex gap-4 text-caption text-neutral-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-primary-600" />
            <span>Repasse</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-primary-100" />
            <span>Retido pela clínica</span>
          </span>
        </div>
      )}

      <ul aria-label="Faturamento por profissional" className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.professional_id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-body-sm">
              <span className="truncate font-semibold">{nameOf(row)}</span>
              <span className="lux-num shrink-0 text-neutral-600">
                {row.commissions === null ? (
                  formatCurrency(row.gross_revenue)
                ) : (
                  <>
                    {`Repasse ${formatCurrency(row.commissions)}`}
                    <span className="text-neutral-400">{` de ${formatCurrency(row.gross_revenue)}`}</span>
                  </>
                )}
              </span>
            </div>
            <div aria-hidden className="h-3 overflow-hidden rounded-md bg-neutral-100">
              <div
                className="flex h-full overflow-hidden rounded-md bg-primary-100"
                style={{ width: share(row.gross_revenue, max) }}
              >
                <div
                  className="bg-primary-600"
                  style={{
                    width:
                      row.commissions === null
                        ? "100%"
                        : share(row.commissions, row.gross_revenue),
                  }}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

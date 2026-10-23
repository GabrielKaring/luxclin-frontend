"use client";

import { Stethoscope } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { formatPeriod } from "@/shared/lib/period";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { ProcedureRevenue } from "@/shared/types/financial";
import { CARD_FRAME, LuxBlockSkeleton, LuxEmptyState, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import {
  CHART_COLORS,
  CHART_FRAME,
  CHART_NEUTRAL,
  LuxChartContainer,
  LuxChartTooltip,
  LuxChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/charts";
import type { RevenueByProcedureQuery } from "../hooks/useRevenueByProcedure";
import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { isAccessDenied, isUserRetryable, throttleMessage } from "@/shared/lib/http-error";

const CONFIG: ChartConfig = { revenue: { label: "Faturamento" } };
const TOP = 5;
const OTHERS_ID = "__outros__";
const OTHERS_NAME = "Outros";

const compact = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

interface Slice {
  id: string;
  label: string;
  revenue: number;
}

function topWithOthers(rows: ProcedureRevenue[]): Slice[] {
  const top = rows.map((row) => ({
    id: row.procedure_id,
    label: row.is_deleted ? `${row.name} (excluído)` : row.name,
    revenue: row.revenue,
  }));
  const tail = top.splice(TOP);

  if (tail.length === 0) return top;

  return [
    ...top,
    {
      id: OTHERS_ID,
      label: OTHERS_NAME,
      revenue: tail.reduce((sum, slice) => sum + slice.revenue, 0),
    },
  ];
}

function colorFor(slice: Slice, index: number): string {
  if (slice.id === OTHERS_ID) return CHART_NEUTRAL;

  return CHART_COLORS[index % CHART_COLORS.length];
}

interface ProcedureRevenueChartProps {
  period: string;
  professionalId: string;
  revenue: RevenueByProcedureQuery;
}

export function ProcedureRevenueChart({
  period,
  professionalId,
  revenue,
}: Readonly<ProcedureRevenueChartProps>) {
  const { data, isPending, isError, error, refetch } = revenue;

  if (isError && isAccessDenied(error)) return null;

  return (
    <section className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <div>
        <h3 className="text-h2">Faturamento por procedimento</h3>
        <p className="text-body-sm text-neutral-600">
          Distribuição do faturamento de {formatPeriod(period)}.
        </p>
      </div>

      <div className={cn("flex flex-col justify-center", CHART_FRAME)}>
        <Body
          data={data}
          isPending={isPending}
          isError={isError}
          error={error}
          period={period}
          filtered={Boolean(professionalId)}
          onRetry={() => refetch()}
        />
      </div>
    </section>
  );
}

interface BodyProps {
  data?: ProcedureRevenue[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  period: string;
  filtered: boolean;
  onRetry: () => void;
}

function Body({ data, isPending, isError, error, period, filtered, onRetry }: Readonly<BodyProps>) {
  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar o faturamento por procedimento"
        message={
          error instanceof FinancialPayloadError
            ? error.message
            : (throttleMessage(error) ?? "O restante do painel continua disponível.")
        }
        action={
          isUserRetryable(error) ? <LuxRetryButton onRetry={onRetry} /> : undefined
        }
      />
    );
  }

  if (isPending || !data) {
    return (
      <LuxBlockSkeleton label="Carregando o faturamento por procedimento" className={cn("w-full", CHART_FRAME)} />
    );
  }

  if (data.length === 0) {
    return (
      <LuxEmptyState
        icon={<Stethoscope className="size-6" />}
        title="Nenhum procedimento faturado neste período"
        message={
          filtered
            ? `Este profissional não concluiu atendimento em ${formatPeriod(period)}.`
            : `Nenhum atendimento foi concluído em ${formatPeriod(period)}.`
        }
      />
    );
  }

  return <Chart slices={topWithOthers(data)} />;
}

function Chart({ slices }: Readonly<{ slices: Slice[] }>) {
  const labelOf = new Map(slices.map((slice) => [slice.id, slice.label]));
  const label = (id: string) => labelOf.get(id) ?? id;

  return (
    <LuxChartContainer config={CONFIG} className={CHART_FRAME}>
      <BarChart
        accessibilityLayer
        layout="vertical"
        data={slices}
        margin={{ top: 4, right: 16, bottom: 0, left: 0 }}
      >
        <CartesianGrid horizontal={false} />
        <XAxis type="number" tickFormatter={(value: number) => compact.format(value)} />
        <YAxis
          type="category"
          dataKey="id"
          tickFormatter={label}
          width={148}
          interval={0}
        />

        <LuxChartTooltip
          content={
            <LuxChartTooltipContent
              labelFormatter={(id) => label(String(id))}
              formatValue={formatCurrency}
            />
          }
        />

        <Bar dataKey="revenue" radius={[0, 4, 4, 0]} maxBarSize={28}>
          {slices.map((slice, index) => (
            <Cell key={slice.id} fill={colorFor(slice, index)} />
          ))}
        </Bar>
      </BarChart>
    </LuxChartContainer>
  );
}

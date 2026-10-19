"use client";

import { Tags } from "lucide-react";
import { Cell, Pie, PieChart } from "recharts";
import { isAccessDenied } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import {
  isProcedureCategory,
  NO_PROCEDURE_CATEGORY_LABEL,
  PROCEDURE_CATEGORY_LABELS,
} from "@/shared/lib/procedure-category";
import { formatCurrency } from "@/shared/lib/utils";
import type { ProcedureRevenue } from "@/shared/types/financial";
import { PROCEDURE_CATEGORY_VALUES, type ProcedureCategory } from "@/shared/types/procedure";
import { LuxEmptyState } from "@/shared/ui";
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
import { FinancialChartCard } from "./FinancialChartCard";

const CONFIG: ChartConfig = {};

const CATEGORY_PALETTE: readonly string[] = [
  ...CHART_COLORS.filter((color) => color !== CHART_NEUTRAL),
  "var(--color-accent-400)",
];

function categoryColor(category: ProcedureCategory): string {
  const index = PROCEDURE_CATEGORY_VALUES.indexOf(category);

  return CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
}

interface Slice {
  id: string;
  label: string;
  revenue: number;
  color: string;
}

function sliceOf(category: string | null): Omit<Slice, "revenue"> {
  if (category === null) {
    return { id: "", label: NO_PROCEDURE_CATEGORY_LABEL, color: CHART_NEUTRAL };
  }

  const known: ProcedureCategory = isProcedureCategory(category) ? category : "other";

  return {
    id: known,
    label: PROCEDURE_CATEGORY_LABELS[known],
    color: categoryColor(known),
  };
}

function byCategory(rows: ProcedureRevenue[]): Slice[] {
  const slices = new Map<string, Slice>();

  for (const row of rows) {
    const base = sliceOf(row.category);
    const current = slices.get(base.id);
    slices.set(base.id, { ...base, revenue: (current?.revenue ?? 0) + row.revenue });
  }

  return [...slices.values()].sort((a, b) => b.revenue - a.revenue);
}

const percent = (value: number, total: number) =>
  total === 0 ? "0%" : `${Math.round((value / total) * 100)}%`;

interface RevenueCompositionChartProps {
  period: string;
  professionalId: string;
  revenue: RevenueByProcedureQuery;
}

export function RevenueCompositionChart({
  period,
  professionalId,
  revenue,
}: Readonly<RevenueCompositionChartProps>) {
  const { data, isPending, isError, error, refetch } = revenue;

  if (isError && isAccessDenied(error)) return null;

  return (
    <FinancialChartCard
      title="Composição da receita"
      subtitle={`Por categoria de procedimento em ${formatPeriod(period)}.`}
      errorTitle="Não foi possível carregar a composição da receita"
      isPending={isPending}
      isError={isError}
      error={error}
      onRetry={() => refetch()}
    >
      {data && (
        <Composition
          slices={byCategory(data)}
          period={period}
          filtered={Boolean(professionalId)}
        />
      )}
    </FinancialChartCard>
  );
}

interface CompositionProps {
  slices: Slice[];
  period: string;
  filtered: boolean;
}

function Composition({ slices, period, filtered }: Readonly<CompositionProps>) {
  if (slices.length === 0) {
    return (
      <LuxEmptyState
        icon={<Tags className="size-6" />}
        title="Nenhuma receita no período"
        message={
          filtered
            ? `Este profissional não concluiu atendimento em ${formatPeriod(period)}.`
            : `Nenhum atendimento foi concluído em ${formatPeriod(period)}.`
        }
      />
    );
  }

  const total = slices.reduce((sum, slice) => sum + slice.revenue, 0);

  return (
    <div className="grid items-center gap-4 sm:grid-cols-2">
      <LuxChartContainer config={CONFIG} className={CHART_FRAME}>
        <PieChart accessibilityLayer>
          <LuxChartTooltip content={<LuxChartTooltipContent formatValue={formatCurrency} />} />
          <Pie
            data={slices}
            dataKey="revenue"
            nameKey="label"
            innerRadius="58%"
            outerRadius="85%"
            paddingAngle={1}
            isAnimationActive={false}
          >
            {slices.map((slice) => (
              <Cell key={slice.id} fill={slice.color} />
            ))}
          </Pie>
        </PieChart>
      </LuxChartContainer>

      <ul aria-label="Receita por categoria" className="flex flex-col gap-2">
        {slices.map((slice) => (
          <li key={slice.id} className="flex items-center gap-2 text-body-sm">
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-xs"
              style={{ background: slice.color }}
            />
            <span className="min-w-0 flex-1 truncate">{slice.label}</span>
            <span className="lux-num text-neutral-600">{formatCurrency(slice.revenue)}</span>
            <span className="lux-num w-10 text-right font-semibold">
              {percent(slice.revenue, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

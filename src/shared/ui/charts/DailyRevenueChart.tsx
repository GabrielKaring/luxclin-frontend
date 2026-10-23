"use client";

import { useId } from "react";
import { CalendarRange } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { isAccessDenied, isUserRetryable, throttleMessage } from "@/shared/lib/http-error";
import { currentPeriod, formatPeriod } from "@/shared/lib/period";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { DailyRevenue } from "@/shared/types/financial";
import { LuxEmptyState } from "../primitives/lux-empty-state";
import { LuxLoadFailed, LuxRetryButton } from "../primitives/lux-load-failed";
import { LuxBlockSkeleton } from "../primitives/lux-skeleton";
import {
  LuxChartContainer,
  LuxChartTooltip,
  LuxChartTooltipContent,
  type ChartConfig,
} from "../primitives/lux-chart";
import { CHART_FRAME } from "./chart-frame";
import { CARD_FRAME } from "../primitives/card";

const CONFIG: ChartConfig = { revenue: { label: "Faturamento" } };

const compact = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function dayOfMonth(date: string): string {
  return date.slice(8, 10);
}

function fullDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
  });
}

type ChartPoint = { date: string; revenue: number | null };

function upToToday(series: DailyRevenue[], period: string): ChartPoint[] {
  if (period !== currentPeriod()) return series;

  const today = new Date().getDate();

  return series.map((point) =>
    Number(dayOfMonth(point.date)) <= today ? point : { date: point.date, revenue: null },
  );
}

interface DailyRevenueChartProps {
  period: string;
  professionalId: string;
  staleTime?: number;
}

export function DailyRevenueChart({
  period,
  professionalId,
  staleTime,
}: Readonly<DailyRevenueChartProps>) {
  const { data, isPending, isError, error, refetch } = useRevenueDaily(
    period,
    professionalId,
    staleTime,
  );

  if (isError && isAccessDenied(error)) return null;

  return (
    <section className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <div>
        <h3 className="text-h2">Faturamento por dia</h3>
        <p className="text-body-sm text-neutral-600">
          Atendimentos concluídos ao longo de {formatPeriod(period)}.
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
  data?: DailyRevenue[];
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
        title="Não foi possível carregar o faturamento por dia"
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
      <LuxBlockSkeleton label="Carregando o faturamento por dia" className={cn("w-full", CHART_FRAME)} />
    );
  }

  if (data.every((point) => point.revenue === 0)) {
    return (
      <LuxEmptyState
        icon={<CalendarRange className="size-6" />}
        title="Nenhum faturamento neste período"
        message={
          filtered
            ? `Este profissional não faturou em ${formatPeriod(period)}.`
            : `Nenhum atendimento gerou faturamento em ${formatPeriod(period)}.`
        }
      />
    );
  }

  return <Chart data={data} period={period} />;
}

function Chart({ data, period }: Readonly<{ data: DailyRevenue[]; period: string }>) {
  const gradientId = `lux-daily-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;

  return (
    <LuxChartContainer config={CONFIG} className={CHART_FRAME}>
      <AreaChart
        accessibilityLayer
        data={upToToday(data, period)}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-revenue)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--chart-revenue)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={dayOfMonth}
          interval="preserveStartEnd"
          minTickGap={16}
        />
        <YAxis width={56} tickFormatter={(value: number) => compact.format(value)} />

        <LuxChartTooltip
          content={
            <LuxChartTooltipContent
              labelFormatter={(label) => fullDay(String(label))}
              formatValue={formatCurrency}
            />
          }
        />

        <Area
          dataKey="revenue"
          type="linear"
          stroke="var(--chart-revenue)"
          strokeWidth={2}
          fill={`url(#${gradientId})`}
        />
      </AreaChart>
    </LuxChartContainer>
  );
}

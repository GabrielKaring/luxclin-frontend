"use client";

import { createContext, useContext, useMemo } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/shared/lib/utils";

export { Tooltip as LuxChartTooltip } from "recharts";

export const CHART_NEUTRAL = "var(--color-neutral-400)";

export const CHART_COLORS = [
  "var(--color-primary-600)",
  "var(--color-accent-600)",
  "var(--color-info-border)",
  "var(--color-warning-border)",
  "var(--color-primary-400)",
  CHART_NEUTRAL,
] as const;

export interface ChartSeries {
  label: string;
  color?: string;
}

export type ChartConfig = Record<string, ChartSeries>;

const ChartConfigContext = createContext<ChartConfig>({});

function useChartConfig() {
  return useContext(ChartConfigContext);
}

interface LuxChartContainerProps {
  config: ChartConfig;
  className?: string;
  children: React.ReactElement;
}

export function LuxChartContainer({ config, className, children }: Readonly<LuxChartContainerProps>) {
  const colorVars = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(config).map(([key, series], index) => [
          `--chart-${key}`,
          series.color ?? CHART_COLORS[index % CHART_COLORS.length],
        ]),
      ) as React.CSSProperties,
    [config],
  );

  return (
    <ChartConfigContext.Provider value={config}>
      <div
        data-slot="chart"
        style={colorVars}
        className={cn(
          "w-full aspect-video text-caption",
          "[&_.recharts-cartesian-grid_line]:stroke-neutral-200",
          "[&_.recharts-cartesian-axis-line]:stroke-neutral-200",
          "[&_.recharts-cartesian-axis-tick-line]:stroke-transparent",
          "[&_.recharts-cartesian-axis-tick_text]:fill-neutral-400",
          "[&_.recharts-rectangle.recharts-tooltip-cursor]:fill-neutral-100",
          "[&_.recharts-curve.recharts-tooltip-cursor]:stroke-neutral-200",
          "[&_.recharts-surface]:outline-hidden",
          className,
        )}
      >
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </ChartConfigContext.Provider>
  );
}

interface TooltipEntry {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string;
  color?: string;
}

interface LuxChartTooltipContentProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  labelFormatter?: (label: string | number) => string;
  formatValue?: (value: number) => string;
}

const numberFormatter = new Intl.NumberFormat("pt-BR");

export function LuxChartTooltipContent({
  active,
  payload,
  label,
  labelFormatter,
  formatValue,
}: Readonly<LuxChartTooltipContentProps>) {
  const config = useChartConfig();

  if (!active || !payload?.length) return null;

  const format = formatValue ?? ((value: number) => numberFormatter.format(value));
  const heading = labelFormatter && label !== undefined ? labelFormatter(label) : label;

  return (
    <div className="rounded-md border border-neutral-200 bg-card px-3 py-2 shadow-md">
      {heading !== undefined && heading !== "" && (
        <p className="text-body-sm font-semibold text-neutral-800">{heading}</p>
      )}
      <ul className="mt-1 flex flex-col gap-1">
        {payload.map((entry) => {
          const key = String(entry.dataKey ?? entry.name ?? "");
          return (
            <li key={key} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-[2px]"
                style={{ background: entry.color ?? `var(--chart-${key})` }}
              />
              <span className="text-caption text-neutral-600">{config[key]?.label ?? entry.name ?? key}</span>
              <span className="lux-num ml-auto text-body-sm font-semibold text-neutral-800">
                {typeof entry.value === "number" ? format(entry.value) : entry.value}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

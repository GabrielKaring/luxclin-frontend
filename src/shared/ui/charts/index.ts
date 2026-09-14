export {
  LuxChartContainer,
  LuxChartTooltip,
  LuxChartTooltipContent,
  CHART_COLORS,
  CHART_NEUTRAL,
} from "../primitives/lux-chart";
export type { ChartConfig, ChartSeries } from "../primitives/lux-chart";
export { CHART_FRAME } from "./chart-frame";
// O DailyRevenueChart não é reexportado aqui de propósito: quem o usa carrega
// por `dynamic(() => import("@/shared/ui/charts/DailyRevenueChart"))`, para o
// recharts não entrar no bundle de quem só quer os primitives.
// O DailyRevenueChartSkeleton também fica fora, por um motivo mais forte: este
// barrel reexporta de `primitives/lux-chart`, que importa recharts, então
// reexportar o esqueleto arrastaria a biblioteca para quem só quer o placeholder.

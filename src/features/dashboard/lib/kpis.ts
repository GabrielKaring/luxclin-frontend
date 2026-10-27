import type { Delta } from "@/shared/lib/delta";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import type { ClinicDashboard, ClinicMonth, MonthNoShow } from "@/shared/types/dashboard";
import {
  occupancySub,
  occupancyValue,
  pendingDelta,
  percentDelta,
  pointsDelta,
  totalDelta,
} from "./indicators";

export interface KpiContent {
  label: string;
  value: string | number;
  sub?: string;
  delta?: string;
  deltaDir?: Delta["dir"];
  lowerIsBetter?: boolean;
}

export interface OperationalKpis {
  appointments: KpiContent;
  occupancy: KpiContent;
  pending: KpiContent;
  procedures: KpiContent;
}

const CONFLICTS_SUB = "horários já ocupados que a agenda recusou";
const NO_CONFLICTS_SUB = "A agenda avisa quando profissional, sala ou aparelho já estão ocupados";

function withDelta(delta: Delta | undefined): Pick<KpiContent, "delta" | "deltaDir"> {
  return { delta: delta?.label, deltaDir: delta?.dir };
}

export function operationalKpis({ today, month }: ClinicDashboard): OperationalKpis {
  const proceduresDelta = percentDelta(month.comparison?.delta_percent);
  const period = formatPeriod(month.period);

  return {
    appointments: {
      label: "Agendamentos hoje",
      value: today.total,
      sub: formatDate(today.date),
      ...withDelta(totalDelta(today.comparison)),
    },
    occupancy: {
      label: "Taxa de ocupação",
      value: occupancyValue(today.occupancy),
      sub: occupancySub(today.occupancy),
      ...withDelta(pointsDelta(today.occupancy?.comparison?.delta_points)),
    },
    pending: {
      label: "Confirmações pendentes",
      value: today.by_status.scheduled,
      ...withDelta(pendingDelta(today.by_status.scheduled, today.comparison)),
      lowerIsBetter: true,
    },
    procedures: {
      label: "Procedimentos realizados",
      value: month.procedures_completed,
      sub: proceduresDelta ? `${period} · vs. mesmo período do mês anterior` : period,
      ...withDelta(proceduresDelta),
    },
  };
}

function noShowSub({ amount, comparison }: MonthNoShow, period: string): string {
  const parts = [period];

  if (amount !== null) parts.push(`${formatCurrency(amount)} que não entraram`);

  if (amount !== null && comparison?.amount != null) {
    parts.push(`vs. ${formatCurrency(comparison.amount)} no mesmo período do mês anterior`);
  } else if (comparison?.delta_percent != null) {
    parts.push("vs. mesmo período do mês anterior");
  }

  return parts.join(" · ");
}

export function noShowKpi({ period, no_show }: ClinicMonth): KpiContent | null {
  if (no_show === null) return null;

  return {
    label: "Faltas no mês",
    value: no_show.count,
    sub: noShowSub(no_show, formatPeriod(period)),
    ...withDelta(percentDelta(no_show.comparison?.delta_percent)),
    lowerIsBetter: true,
  };
}

export function conflictsKpi({ period, conflicts_blocked }: ClinicMonth): KpiContent | null {
  if (conflicts_blocked === null) return null;

  const meaning = conflicts_blocked === 0 ? NO_CONFLICTS_SUB : CONFLICTS_SUB;

  return {
    label: "Conflitos evitados",
    value: conflicts_blocked,
    sub: `${formatPeriod(period)} · ${meaning}`,
  };
}

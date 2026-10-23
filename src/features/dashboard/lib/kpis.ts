import type { Delta } from "@/shared/lib/delta";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import type { ClinicDashboard } from "@/shared/types/dashboard";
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

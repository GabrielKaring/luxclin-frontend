"use client";

import type { ReactNode } from "react";
import { calendarDate, formatTime, monthYearLabel } from "@/shared/lib/datetime";
import { isAccessDenied } from "@/shared/lib/http-error";
import { cn, formatCurrency, formatDate } from "@/shared/lib/utils";
import { useCanViewPrices } from "@/shared/hooks/useCanViewPrices";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { ClientSummary } from "@/shared/types/client";
import { LuxSkeleton } from "../../primitives/lux-skeleton";
import { AccessDeniedNotice } from "../AccessRestrictionNotice/AccessDeniedNotice";

const NO_DATA = "—";

export interface PatientSummaryState {
  data?: ClientSummary;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
}

export function PatientMetrics({ summary }: Readonly<{ summary: PatientSummaryState }>) {
  const timeZone = useClinicTimezone();
  const canViewPrices = useCanViewPrices();

  if (summary.isLoading) {
    return (
      <output className={metricsGrid(canViewPrices)}>
        <span className="sr-only">Carregando os números do paciente</span>
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
        {canViewPrices && <LuxSkeleton className="h-11 w-40" />}
      </output>
    );
  }

  if (summary.isError && isAccessDenied(summary.error)) {
    return <AccessDeniedNotice error={summary.error} />;
  }

  const data = summary.isError ? undefined : summary.data;
  const investment = data?.total_investment;
  const showsInvestment = canViewPrices && investment !== null;

  return (
    <dl className={metricsGrid(showsInvestment)}>
      <Metric label="Sessões totais" value={data ? data.completed_sessions : NO_DATA} />
      <Metric label="Última visita" value={data ? lastVisitLabel(data, timeZone) : NO_DATA} />
      <Metric label="Próxima" value={data ? nextAppointmentLabel(data, timeZone) : NO_DATA} />
      {showsInvestment && (
        <Metric
          label="Investimento total"
          value={investment === undefined ? NO_DATA : formatCurrency(investment)}
        />
      )}
    </dl>
  );
}

function metricsGrid(fourMetrics: boolean): string {
  return cn("grid gap-5 sm:grid-cols-2", fourMetrics ? "lg:grid-cols-4" : "lg:grid-cols-3");
}

export function PatientSince({ summary }: Readonly<{ summary: PatientSummaryState }>) {
  const timeZone = useClinicTimezone();
  const firstVisit = summary.isError ? null : summary.data?.first_visit;

  return <>Paciente desde {firstVisit ? monthYearLabel(firstVisit, timeZone) : NO_DATA}</>;
}

function lastVisitLabel(summary: ClientSummary, timeZone: string | undefined): string {
  if (!summary.last_visit) return "Nenhuma ainda";

  return formatDate(calendarDate(summary.last_visit, timeZone));
}

function nextAppointmentLabel(summary: ClientSummary, timeZone: string | undefined): string {
  if (!summary.next_appointment) return "Nenhuma agendada";

  const day = formatDate(calendarDate(summary.next_appointment, timeZone));

  return `${day} · ${formatTime(summary.next_appointment, timeZone)}`;
}

function Metric({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-h3">{label}</dt>
      <dd className="lux-num text-stat">{value}</dd>
    </div>
  );
}

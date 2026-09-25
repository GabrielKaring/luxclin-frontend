"use client";

import type { ReactNode } from "react";
import { calendarDate, formatTime, monthYearLabel } from "@/shared/lib/datetime";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { ClientSummary } from "@/shared/types/client";
import { LuxSkeleton } from "../../primitives/lux-skeleton";

const NO_DATA = "—";

export interface PatientSummaryState {
  data?: ClientSummary;
  isLoading: boolean;
  isError: boolean;
}

export function PatientMetrics({ summary }: Readonly<{ summary: PatientSummaryState }>) {
  const timeZone = useClinicTimezone();

  if (summary.isLoading) {
    return (
      <output className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <span className="sr-only">Carregando os números do paciente</span>
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
      </output>
    );
  }

  const data = summary.isError ? undefined : summary.data;

  return (
    <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <Metric label="Sessões totais" value={data ? data.completed_sessions : NO_DATA} />
      <Metric label="Última visita" value={data ? lastVisitLabel(data, timeZone) : NO_DATA} />
      <Metric label="Próxima" value={data ? nextAppointmentLabel(data, timeZone) : NO_DATA} />
      <Metric
        label="Investimento total"
        value={data ? formatCurrency(data.total_investment) : NO_DATA}
      />
    </dl>
  );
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

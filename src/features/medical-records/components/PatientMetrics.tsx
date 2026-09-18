"use client";

import type { ReactNode } from "react";
import { useClientAppointments } from "@/shared/hooks/useClientAppointments";
import { LuxSkeleton } from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { formatDate } from "@/shared/lib/utils";

const NO_DATA = "—";

export function PatientMetrics({ patientId }: Readonly<{ patientId: string }>) {
  const timeZone = useClinicTimezone();
  const { data, isLoading, isError } = useClientAppointments(patientId, { status: "completed" });

  if (isLoading) {
    return (
      <output className="grid gap-5 sm:grid-cols-2">
        <span className="sr-only">Carregando os números do paciente</span>
        <LuxSkeleton className="h-11 w-40" />
        <LuxSkeleton className="h-11 w-40" />
      </output>
    );
  }

  const lastVisit = data?.data[0]?.starts_at;

  return (
    <dl className="grid gap-5 sm:grid-cols-2">
      <Metric label="Sessões totais" value={isError ? NO_DATA : (data?.meta.total ?? 0)} />
      <Metric
        label="Última visita"
        value={
          isError
            ? NO_DATA
            : lastVisit
              ? formatDate(calendarDate(lastVisit, timeZone))
              : "Nenhuma ainda"
        }
      />
    </dl>
  );
}

function Metric({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-h3">{label}</dt>
      <dd className="lux-num text-stat">{value}</dd>
    </div>
  );
}

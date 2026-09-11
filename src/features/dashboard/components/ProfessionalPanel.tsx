"use client";

import { isUserRetryable } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import type { ProfessionalDashboard } from "@/shared/types/dashboard";
import { Button, LuxAccessDenied, LuxLoadFailed, LuxStatCard } from "@/shared/ui";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";
import { failureMessage, isForbidden } from "../lib/errors";
import { ProfessionalPanelSkeleton } from "./ProfessionalPanelSkeleton";
import { UpcomingAppointments } from "./UpcomingAppointments";

function DayIndicators({ data }: Readonly<{ data: ProfessionalDashboard }>) {
  const { today, month } = data;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <LuxStatCard label="Atendimentos hoje" value={today.total} sub={formatDate(today.date)} />
      <LuxStatCard label="Agendados" value={today.by_status.scheduled} />
      <LuxStatCard label="Confirmados" value={today.by_status.confirmed} />
      <LuxStatCard label="Em andamento" value={today.by_status.in_progress} />
      <LuxStatCard label="Concluídos" value={today.by_status.completed} />
      <LuxStatCard label="Cancelados" value={today.by_status.cancelled} />
      <LuxStatCard label="Faltas" value={today.by_status.no_show} />
      <LuxStatCard
        label="Procedimentos no mês"
        value={month.procedures_completed}
        sub={formatPeriod(month.period)}
      />
    </div>
  );
}

interface ProfessionalPanelProps {
  timeZone?: string;
}

export function ProfessionalPanel({ timeZone }: Readonly<ProfessionalPanelProps>) {
  const { data, isPending, isFetching, isError, error, refetch } = useProfessionalDashboard();

  if (isPending) return <ProfessionalPanelSkeleton />;

  if (isError || !data) {
    if (isForbidden(error)) return <LuxAccessDenied />;

    return (
      <LuxLoadFailed
        title="Não foi possível carregar os seus indicadores"
        message={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
              {isFetching ? "Carregando..." : "Tentar de novo"}
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <DayIndicators data={data} />
      <UpcomingAppointments
        appointments={data.upcoming}
        today={data.today.date}
        timeZone={timeZone}
      />
    </div>
  );
}

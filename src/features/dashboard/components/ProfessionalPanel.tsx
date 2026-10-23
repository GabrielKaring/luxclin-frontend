"use client";

import {
  accessRestriction,
  failureMessage,
  isForbidden,
  isUserRetryable,
} from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import type { ProfessionalDashboard } from "@/shared/types/dashboard";
import {
  AccessRestrictionNotice,
  LuxAccessDenied,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRefreshFailed,
  LuxRetryButton,
  LuxStatCard,
} from "@/shared/ui";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";
import { attendancesLabel } from "../lib/header";
import { ProfessionalPanelSkeleton } from "./ProfessionalPanelSkeleton";
import { UpcomingAppointments } from "./UpcomingAppointments";

function DayIndicators({ data }: Readonly<{ data: ProfessionalDashboard }>) {
  const { today, month } = data;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <LuxStatCard label="Atendimentos hoje" value={today.total} sub={formatDate(today.date)} />
      <LuxStatCard label="Pendentes" value={today.by_status.scheduled} />
      <LuxStatCard label="Confirmados" value={today.by_status.confirmed} />
      <LuxStatCard label="Em atendimento" value={today.by_status.in_progress} />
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
  greeting: string;
  today: string;
  timeZone?: string;
}

export function ProfessionalPanel({
  greeting,
  today,
  timeZone,
}: Readonly<ProfessionalPanelProps>) {
  const { data, isPending, isFetching, isError, error, refetch } = useProfessionalDashboard();

  const header = (subtitle: string) => <LuxPageHeader title={greeting} subtitle={subtitle} />;

  if (isPending) {
    return (
      <div>
        {header(today)}
        <ProfessionalPanelSkeleton />
      </div>
    );
  }

  const retry = isUserRetryable(error) ? (
    <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
  ) : undefined;

  const restriction = accessRestriction(error);

  if (restriction) {
    return (
      <div>
        {header(today)}
        <AccessRestrictionNotice restriction={restriction} />
      </div>
    );
  }

  if (!data || isForbidden(error)) {
    if (isForbidden(error)) {
      return (
        <div>
          {header(today)}
          <LuxAccessDenied />
        </div>
      );
    }

    return (
      <div>
        {header(today)}
        <LuxLoadFailed
          title="Não foi possível carregar os seus indicadores"
          message={failureMessage(error)}
          action={retry}
        />
      </div>
    );
  }

  return (
    <div>
      {header(`${today} · ${attendancesLabel(data.today.total)}`)}

      <div className="space-y-6">
        <LuxRefreshFailed
          failed={isError}
          message="Não foi possível atualizar os seus indicadores. Você está vendo os últimos dados carregados."
          detail={failureMessage(error)}
          action={retry}
        />
        <DayIndicators data={data} />
        <UpcomingAppointments
          appointments={data.upcoming}
          today={data.today.date}
          timeZone={timeZone}
        />
      </div>
    </div>
  );
}

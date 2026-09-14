"use client";

import { History, User } from "lucide-react";
import { Button, LuxEmptyState, LuxLoadFailed, LuxPageHeader } from "@/shared/ui";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { usePortalAppointmentList } from "../hooks/usePortalAppointments";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { formatAppointmentTime, formatFullDate } from "../lib/format";
import { LoadMore } from "./LoadMore";

function TimelineEntry({ appointment }: Readonly<{ appointment: PortalAppointment }>) {
  const timeZone = useClinicTimezone();

  return (
    <li className="group relative flex gap-4 pb-6 last:pb-0">
      <span
        aria-hidden
        className="absolute top-4 bottom-0 left-[7px] w-px bg-neutral-200 group-last:hidden"
      />
      <span
        aria-hidden
        className="relative mt-1.5 size-3.5 shrink-0 rounded-full border-2 border-primary-600 bg-white"
      />

      <div className="min-w-0 flex-1">
        <p className="text-caption">
          {formatFullDate(appointment.starts_at, timeZone)} às{" "}
          <span className="lux-num">
            {formatAppointmentTime(appointment.starts_at, timeZone)}
          </span>
        </p>
        <h2 className="text-h2 mt-0.5 truncate">
          {appointment.procedure?.name ?? "Procedimento"}
        </h2>
        {appointment.professional && (
          <p className="text-body-sm mt-1 flex min-w-0 items-center gap-1.5 text-neutral-600">
            <User className="size-4 shrink-0 text-neutral-400" />
            <span className="truncate">{appointment.professional.name}</span>
          </p>
        )}
      </div>
    </li>
  );
}

export function MyHistoryTimeline() {
  const { data, isLoading, isError, isFetching, hasNextPage, fetchNextPage, refetch } =
    usePortalAppointmentList("past", "completed");

  const appointments = data?.appointments ?? [];

  function content() {
    if (isLoading) {
      return (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-lg border border-neutral-200 bg-white shadow-sm" />
          <div className="h-20 animate-pulse rounded-lg border border-neutral-200 bg-white shadow-sm" />
        </div>
      );
    }

    if (isError && appointments.length === 0) {
      return (
        <LuxLoadFailed
          title="Não foi possível carregar seu histórico"
          message="Verifique a conexão e tente de novo."
          action={
            <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
              {isFetching ? "Carregando…" : "Tentar novamente"}
            </Button>
          }
        />
      );
    }

    if (appointments.length === 0) {
      return (
        <LuxEmptyState
          icon={<History className="size-6" />}
          title="Você ainda não tem atendimentos realizados"
          message="Depois do seu primeiro procedimento, ele aparece aqui."
        />
      );
    }

    return (
      <div className="space-y-3">
        <ul>
          {appointments.map((appointment) => (
            <TimelineEntry key={appointment.id} appointment={appointment} />
          ))}
        </ul>

        <LoadMore
          hasNextPage={hasNextPage}
          isError={isError}
          isFetching={isFetching}
          errorMessage="Não foi possível atualizar o histórico."
          onLoadMore={fetchNextPage}
          onRetry={refetch}
        />
      </div>
    );
  }

  return (
    <div>
      <LuxPageHeader
        title="Meu histórico"
        subtitle="Os procedimentos que você já realizou na clínica."
      />
      {content()}
    </div>
  );
}

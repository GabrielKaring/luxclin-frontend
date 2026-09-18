"use client";

import { CalendarCheck } from "lucide-react";
import { useAgenda } from "@/shared/hooks/useAgenda";
import { isForbidden } from "@/shared/lib/appointments/errors";
import { agendaAppointmentHref } from "@/shared/lib/appointments/links";
import { formatTime, withinNextHours } from "@/shared/lib/datetime";
import { isUserRetryable } from "@/shared/lib/http-error";
import type { Appointment } from "@/shared/types/appointment";
import { cn } from "@/shared/lib/utils";
import {
  CARD_FRAME,
  LuxAppointmentCard,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxSkeleton,
} from "@/shared/ui";
import { useTickingNow } from "../hooks/useTickingNow";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import { failureMessage } from "../lib/errors";

const WINDOW_HOURS = 4;
const ROWS = [0, 1, 2];
const OPEN_STATUSES = new Set<Appointment["status"]>(["scheduled", "confirmed"]);
const TICK_IN_MS = 60_000;

interface ClinicUpcomingProps {
  date: string;
  timeZone?: string;
}

function upcoming(appointments: Appointment[], now: number): Appointment[] {
  return appointments
    .filter(
      (appointment) =>
        OPEN_STATUSES.has(appointment.status) &&
        withinNextHours(appointment.scheduled_at, WINDOW_HOURS, now),
    )
    .sort((left, right) => left.scheduled_at.localeCompare(right.scheduled_at));
}

export function ClinicUpcoming({ date, timeZone }: Readonly<ClinicUpcomingProps>) {
  const now = useTickingNow(TICK_IN_MS);
  const { data, isPending, isFetching, isError, error, refetch } = useAgenda(
    date,
    undefined,
    DASHBOARD_STALE_TIME,
  );

  if (isForbidden(error)) return null;

  return (
    <section className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <h2 className="text-h2">Próximas {WINDOW_HOURS} horas</h2>

      {isPending && (
        <output className="flex flex-col gap-2">
          <span className="sr-only">Carregando atendimentos</span>
          {ROWS.map((row) => (
            <LuxSkeleton key={row} className="h-[74px]" />
          ))}
        </output>
      )}

      {!isPending && isError && !data && (
        <LuxLoadFailed
          title="Não foi possível carregar os atendimentos do dia"
          message={failureMessage(error)}
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
            ) : undefined
          }
        />
      )}

      {data && <UpcomingList appointments={upcoming(data, now)} timeZone={timeZone} />}
    </section>
  );
}

function UpcomingList({
  appointments,
  timeZone,
}: Readonly<{ appointments: Appointment[]; timeZone?: string }>) {
  if (appointments.length === 0) {
    return (
      <LuxEmptyState
        icon={<CalendarCheck className="size-6" />}
        title="Nenhum atendimento nas próximas horas"
        message={`Nada marcado para as próximas ${WINDOW_HOURS} horas na agenda de hoje.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {appointments.map((appointment) => (
        <LuxAppointmentCard
          key={appointment.id}
          href={agendaAppointmentHref(appointment.id, appointment.scheduled_at, timeZone)}
          time={formatTime(appointment.scheduled_at, timeZone)}
          duration={`${appointment.duration_minutes}min`}
          patient={appointment.patient_name ?? "Paciente removido"}
          service={appointment.procedure_name ?? "Procedimento removido"}
          professional={appointment.professional_name}
          room={appointment.room_name}
          status={appointment.status}
        />
      ))}
    </div>
  );
}

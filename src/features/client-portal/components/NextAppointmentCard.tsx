"use client";

import { CalendarDays, Clock, User } from "lucide-react";
import { LuxStatusBadge } from "@/shared/ui";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { useClinicTimezone } from "../hooks/useClinicTimezone";
import {
  formatAppointmentDate,
  formatAppointmentTime,
  formatDuration,
} from "../lib/format";

interface NextAppointmentCardProps {
  appointment: PortalAppointment;
}

export function NextAppointmentCard({ appointment }: Readonly<NextAppointmentCardProps>) {
  const duration = formatDuration(appointment.procedure?.duration_minutes ?? null);
  const timeZone = useClinicTimezone();

  return (
    <article className="rounded-md border border-l-[3px] border-neutral-200 border-l-primary-600 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-h3">Próximo agendamento</p>
          <h2 className="text-h2 mt-1 truncate">
            {appointment.procedure?.name ?? "Procedimento"}
          </h2>
        </div>
        <LuxStatusBadge status={appointment.status} />
      </div>

      <dl className="mt-4 space-y-2 text-body-sm text-neutral-600">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 shrink-0 text-neutral-400" />
          <dt className="sr-only">Data</dt>
          <dd className="lux-num font-semibold text-neutral-800">
            {formatAppointmentDate(appointment.starts_at, timeZone)} às{" "}
            {formatAppointmentTime(appointment.starts_at, timeZone)}
          </dd>
        </div>

        {duration && (
          <div className="flex items-center gap-2">
            <Clock className="size-4 shrink-0 text-neutral-400" />
            <dt className="sr-only">Duração</dt>
            <dd>{duration}</dd>
          </div>
        )}

        {appointment.professional && (
          <div className="flex items-center gap-2">
            <User className="size-4 shrink-0 text-neutral-400" />
            <dt className="sr-only">Profissional</dt>
            <dd className="truncate">{appointment.professional.name}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

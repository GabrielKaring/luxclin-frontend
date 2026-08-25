"use client";

import { Clock, User } from "lucide-react";
import { Button, LuxStatusBadge } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import {
  CANCEL_WINDOW_HOURS,
  canCancel,
  isOpen,
  isUpcoming,
  isVoided,
} from "../lib/appointments";
import { useClinicTimezone } from "../hooks/useClinicTimezone";
import {
  formatAppointmentDate,
  formatAppointmentTime,
  formatDuration,
} from "../lib/format";

interface AppointmentListItemProps {
  appointment: PortalAppointment;
  onCancel?: (appointment: PortalAppointment) => void;
}

export function AppointmentListItem({
  appointment,
  onCancel,
}: Readonly<AppointmentListItemProps>) {
  const duration = formatDuration(appointment.procedure?.duration_minutes ?? null);
  const timeZone = useClinicTimezone();
  const noticeId = `cancel-notice-${appointment.id}`;

  const offersCancel = !!onCancel && isOpen(appointment) && isUpcoming(appointment);
  const cancellable = offersCancel && canCancel(appointment);

  return (
    <article
      className={cn(
        "rounded-md border border-neutral-200 bg-white p-4",
        isVoided(appointment) && "opacity-70"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-h2 truncate">{appointment.procedure?.name ?? "Procedimento"}</h2>
          <p className="lux-num text-body-sm mt-1 font-semibold text-neutral-800">
            {formatAppointmentDate(appointment.starts_at, timeZone)} às{" "}
            {formatAppointmentTime(appointment.starts_at, timeZone)}
          </p>
        </div>
        <LuxStatusBadge status={appointment.status} />
      </div>

      <div className="text-body-sm mt-3 flex flex-wrap gap-x-4 gap-y-1 text-neutral-600">
        {duration && (
          <span className="flex items-center gap-1.5">
            <Clock className="size-4 text-neutral-400" />
            {duration}
          </span>
        )}
        {appointment.professional && (
          <span className="flex min-w-0 items-center gap-1.5">
            <User className="size-4 shrink-0 text-neutral-400" />
            <span className="truncate">{appointment.professional.name}</span>
          </span>
        )}
      </div>

      {offersCancel && (
        <div className="mt-4 space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            disabled={!cancellable}
            aria-describedby={cancellable ? undefined : noticeId}
            onClick={() => onCancel(appointment)}
          >
            Cancelar agendamento
          </Button>
          {!cancellable && (
            <p id={noticeId} className="text-body-sm text-neutral-600">
              Cancelamentos com menos de {CANCEL_WINDOW_HOURS}h de antecedência devem ser feitos
              por telefone com a clínica.
            </p>
          )}
        </div>
      )}
    </article>
  );
}

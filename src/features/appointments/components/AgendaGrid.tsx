"use client";

import { useMemo } from "react";
import { cn } from "@/shared/lib/utils";
import {
  CARD_FRAME,
  LuxAppointmentBlock,
  LuxAppointmentCard,
  LuxEmptyState,
} from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { needsReview } from "@/shared/lib/appointments/eligibility";
import { agendaHours } from "../lib/hours";
import { ConfirmPresenceButton } from "./ConfirmPresenceButton";
import { formatTime, hourAt, weekdayOf } from "@/shared/lib/datetime";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface Professional {
  id: string;
  name: string;
}

interface AgendaGridProps {
  date: string;
  appointments: Appointment[];
  professionals: Professional[];
  onSelectSlot?: (prefill: { date: string; time: string; professionalId: string }) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
}

export function AgendaGrid({
  date,
  appointments,
  professionals,
  onSelectSlot,
  onSelectAppointment,
  onConfirmPresence,
  confirmingIds,
}: Readonly<AgendaGridProps>) {
  const timeZone = useClinicTimezone();
  const { data: settings } = useClinicSettings();

  const hours = useMemo(
    () =>
      agendaHours(
        settings?.business_hours,
        [weekdayOf(date)],
        appointments.map((a) => hourAt(a.scheduled_at, timeZone)),
      ),
    [settings?.business_hours, date, appointments, timeZone],
  );

  if (professionals.length === 0) {
    return <LuxEmptyState title="Sem profissionais" message="Cadastre profissionais para visualizar a agenda." />;
  }

  return (
    <>
      <div className={cn(CARD_FRAME, "hidden overflow-x-auto lg:block")}>
        <div
          className="grid min-w-180"
          style={{ gridTemplateColumns: `72px repeat(${professionals.length}, minmax(0, 1fr))` }}
        >
          <div className="sticky left-0 z-10 border-b border-neutral-200 bg-neutral-50" />
          {professionals.map((p) => (
            <div key={p.id} className="border-b border-l border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-sm font-semibold text-neutral-800">
              {p.name}
            </div>
          ))}

          {hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="border-b border-neutral-100 px-2 py-2 text-right text-caption">
                {String(hour).padStart(2, "0")}:00
              </div>
              {professionals.map((p) => {
                const cell = appointments.filter(
                  (a) => a.professional_id === p.id && hourAt(a.scheduled_at, timeZone) === hour,
                );
                const cellClass = "min-h-14 border-b border-l border-neutral-100 p-1";

                if (cell.length === 0) {
                  if (!onSelectSlot) return <div key={p.id + hour} className={cellClass} />;

                  return (
                    <button
                      key={p.id + hour}
                      type="button"
                      aria-label="Criar agendamento neste horário"
                      onClick={() =>
                        onSelectSlot({ date, time: `${String(hour).padStart(2, "0")}:00`, professionalId: p.id })
                      }
                      className={cn(cellClass, "text-left hover:bg-neutral-50")}
                    />
                  );
                }

                return (
                  <div key={p.id + hour} className={cn(cellClass, "space-y-1")}>
                    {cell.map((a) => (
                      <LuxAppointmentBlock
                        key={a.id}
                        time={formatTime(a.scheduled_at, timeZone)}
                        patient={a.patient_name ?? "Paciente"}
                        service={a.procedure_name}
                        status={a.status}
                        inReview={needsReview(a)}
                        onClick={() => onSelectAppointment(a)}
                        action={
                          <ConfirmPresenceButton
                            appointment={a}
                            onConfirm={onConfirmPresence}
                            confirmingIds={confirmingIds}
                          />
                        }
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 lg:hidden">
        {appointments.length === 0 ? (
          <LuxEmptyState title="Sem agendamentos" message="Nenhum agendamento para este dia." />
        ) : (
          [...appointments]
            .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
            .map((a) => (
              <LuxAppointmentCard
                key={a.id}
                time={formatTime(a.scheduled_at, timeZone)}
                duration={`${a.duration_minutes}min`}
                patient={a.patient_name ?? "Paciente"}
                service={a.procedure_name ?? ""}
                professional={a.professional_name}
                room={a.room_name}
                status={a.status}
                inReview={needsReview(a)}
                onClick={() => onSelectAppointment(a)}
                action={
                  <ConfirmPresenceButton
                    appointment={a}
                    onConfirm={onConfirmPresence}
                    confirmingIds={confirmingIds}
                  />
                }
              />
            ))
        )}
      </div>
    </>
  );
}

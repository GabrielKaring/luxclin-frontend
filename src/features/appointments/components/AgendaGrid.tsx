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
import { agendaTimeline, blockDensity, type PlacedAppointment } from "../lib/timeline";
import { AgendaHourCell, hourRows } from "./AgendaHourCell";
import { ConfirmPresenceButton } from "./ConfirmPresenceButton";
import { formatTime } from "@/shared/lib/datetime";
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

  const timeline = useMemo(
    () =>
      agendaTimeline(
        professionals.map((p) => ({
          key: p.id,
          day: date,
          appointments: appointments.filter((a) => a.professional_id === p.id),
        })),
        settings?.business_hours,
        timeZone,
        { blocking: "covered" },
      ),
    [professionals, date, appointments, settings?.business_hours, timeZone],
  );

  function renderBlock({ appointment: a, height }: PlacedAppointment) {
    return (
      <LuxAppointmentBlock
        time={formatTime(a.scheduled_at, timeZone)}
        patient={a.patient_name ?? "Paciente"}
        service={a.procedure_name}
        status={a.status}
        inReview={needsReview(a)}
        density={blockDensity(height)}
        onClick={() => onSelectAppointment(a)}
        action={
          <ConfirmPresenceButton appointment={a} onConfirm={onConfirmPresence} confirmingIds={confirmingIds} />
        }
      />
    );
  }

  if (professionals.length === 0) {
    return <LuxEmptyState title="Sem profissionais" message="Cadastre profissionais para visualizar a agenda." />;
  }

  return (
    <>
      <div className={cn(CARD_FRAME, "hidden overflow-x-auto lg:block")}>
        <div
          className="grid min-w-180"
          style={{
            gridTemplateColumns: `72px repeat(${professionals.length}, minmax(0, 1fr))`,
            gridTemplateRows: hourRows(timeline.hours.length),
          }}
        >
          <div className="sticky left-0 z-10 border-b border-neutral-200 bg-neutral-50" />
          {professionals.map((p) => (
            <div key={p.id} className="border-b border-l border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-sm font-semibold text-neutral-800">
              {p.name}
            </div>
          ))}

          {timeline.hours.map((hour, row) => {
            const time = `${String(hour).padStart(2, "0")}:00`;

            return (
              <div key={hour} className="contents">
                <div className="border-b border-neutral-100 px-2 py-2 text-right text-caption">{time}</div>
                {professionals.map((p) => (
                  <AgendaHourCell
                    key={p.id + hour}
                    row={row}
                    layout={timeline.columns.get(p.id)}
                    createLabel="Criar agendamento neste horário"
                    onCreate={onSelectSlot && (() => onSelectSlot({ date, time, professionalId: p.id }))}
                    renderBlock={renderBlock}
                  />
                ))}
              </div>
            );
          })}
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

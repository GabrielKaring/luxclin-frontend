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
import { needsReview, reminderNotSent } from "@/shared/lib/appointments/eligibility";
import { agendaTimeline, blockDensity, type PlacedAppointment } from "../lib/timeline";
import { nowPosition } from "../lib/now";
import { useAgendaNow } from "../hooks/useAgendaNow";
import { AgendaHourCell, AgendaHourLabel, hourRows } from "./AgendaHourCell";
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
  today: string;
  appointments: Appointment[];
  professionals: Professional[];
  onSelectSlot?: (prefill: { date: string; time: string; professionalId: string }) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
}

export function AgendaGrid({
  date,
  today,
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
  const now = useAgendaNow(timeZone, date === today);
  const isToday = date === (now?.day ?? today);
  const nowAt = now?.day === date ? nowPosition(now, timeline.hours) : null;

  function renderBlock({ appointment: a, height }: PlacedAppointment) {
    return (
      <LuxAppointmentBlock
        time={formatTime(a.scheduled_at, timeZone)}
        patient={a.patient_name ?? "Paciente"}
        service={a.procedure_name}
        status={a.status}
        inReview={needsReview(a)}
        reminderNotSent={reminderNotSent(a)}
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
          <div
            className={cn(
              "sticky left-0 z-10 flex items-center justify-end border-b border-neutral-200 px-2",
              isToday ? "bg-blush" : "bg-neutral-50",
            )}
          >
            {isToday && (
              <span aria-current="date" className="text-caption font-semibold text-primary-800">
                Hoje
              </span>
            )}
          </div>
          {professionals.map((p) => (
            <div
              key={p.id}
              className={cn(
                "border-b border-l border-neutral-200 px-3 py-2 text-center text-sm font-semibold text-neutral-800",
                isToday ? "bg-blush" : "bg-neutral-50",
              )}
            >
              {p.name}
            </div>
          ))}

          {timeline.hours.map((hour, row) => {
            const time = `${String(hour).padStart(2, "0")}:00`;
            const nowHere = now && nowAt?.row === row ? { ...nowAt, label: now.label } : undefined;

            return (
              <div key={hour} className="contents">
                <AgendaHourLabel time={time} now={nowHere} />
                {professionals.map((p) => (
                  <AgendaHourCell
                    key={p.id + hour}
                    row={row}
                    layout={timeline.columns.get(p.id)}
                    createLabel="Criar agendamento neste horário"
                    onCreate={onSelectSlot && (() => onSelectSlot({ date, time, professionalId: p.id }))}
                    renderBlock={renderBlock}
                    today={isToday}
                    nowOffset={nowHere?.offset}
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
                reminderNotSent={reminderNotSent(a)}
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

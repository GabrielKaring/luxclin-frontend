"use client";

import { useMemo } from "react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME, LuxAppointmentBlock, LuxAppointmentCard, LuxEmptyState } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { needsReview, reminderNotSent } from "@/shared/lib/appointments/eligibility";
import { agendaTimeline, blockDensity, type PlacedAppointment } from "../lib/timeline";
import { nowPosition } from "../lib/now";
import { useAgendaNow } from "../hooks/useAgendaNow";
import { AgendaHourCell, AgendaHourLabel, hourRows } from "./AgendaHourCell";
import { ConfirmPresenceButton } from "./ConfirmPresenceButton";
import { dayOfMonth, formatTime, weekdayLabel } from "@/shared/lib/datetime";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface AgendaWeekGridProps {
  days: string[];
  today: string;
  appointments: Appointment[];
  onSelectSlot?: (prefill: { date: string; time: string }) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
}

export function AgendaWeekGrid({
  days,
  today,
  appointments,
  onSelectSlot,
  onSelectAppointment,
  onConfirmPresence,
  confirmingIds,
}: Readonly<AgendaWeekGridProps>) {
  const timeZone = useClinicTimezone();
  const { data: settings } = useClinicSettings();

  const timeline = useMemo(
    () =>
      agendaTimeline(
        days.map((day) => ({ key: day, day, appointments })),
        settings?.business_hours,
        timeZone,
        { blocking: "start" },
      ),
    [days, appointments, settings?.business_hours, timeZone],
  );
  const now = useAgendaNow(timeZone, days.includes(today));
  const currentDay = now?.day ?? today;
  const nowAt = now && days.includes(now.day) ? nowPosition(now, timeline.hours) : null;

  function renderBlock({ appointment: a, height }: PlacedAppointment) {
    return (
      <LuxAppointmentBlock
        time={formatTime(a.scheduled_at, timeZone)}
        patient={a.patient_name ?? "Paciente"}
        service={[a.professional_name, a.room_name].filter(Boolean).join(" · ")}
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

  return (
    <>
      <div className={cn(CARD_FRAME, "hidden overflow-x-auto lg:block")}>
        <div
          className="grid min-w-180"
          style={{
            gridTemplateColumns: `72px repeat(${days.length}, minmax(0, 1fr))`,
            gridTemplateRows: hourRows(timeline.hours.length),
          }}
        >
          <div className="sticky left-0 z-10 border-b border-neutral-200 bg-neutral-50" />
          {days.map((day) => (
            <div
              key={day}
              aria-current={day === currentDay ? "date" : undefined}
              className={cn(
                "border-b border-l border-neutral-200 px-3 py-2 text-center",
                day === currentDay ? "bg-blush" : "bg-neutral-50",
              )}
            >
              <div className="text-caption">{weekdayLabel(day)}</div>
              <div
                className={cn(
                  "text-h2",
                  day === currentDay ? "text-primary-800" : "text-neutral-800",
                )}
              >
                {dayOfMonth(day)}
              </div>
            </div>
          ))}

          {timeline.hours.map((hour, row) => {
            const time = `${String(hour).padStart(2, "0")}:00`;
            const nowHere = now && nowAt?.row === row ? { ...nowAt, label: now.label } : undefined;

            return (
              <div key={hour} className="contents">
                <AgendaHourLabel time={time} now={nowHere} />
                {days.map((day) => (
                  <AgendaHourCell
                    key={day + hour}
                    row={row}
                    layout={timeline.columns.get(day)}
                    createLabel={`Criar agendamento em ${day} às ${time}`}
                    onCreate={onSelectSlot && (() => onSelectSlot({ date: day, time }))}
                    renderBlock={renderBlock}
                    today={day === currentDay}
                    nowOffset={nowHere && day === now?.day ? nowHere.offset : undefined}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 lg:hidden">
        {appointments.length === 0 ? (
          <LuxEmptyState title="Sem agendamentos" message="Nenhum agendamento nesta semana." />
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

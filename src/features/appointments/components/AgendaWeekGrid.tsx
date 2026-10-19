"use client";

import { useMemo } from "react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME, LuxAppointmentBlock, LuxAppointmentCard, LuxEmptyState } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { needsReview } from "@/shared/lib/appointments/eligibility";
import { agendaHours } from "../lib/hours";
import { ConfirmPresenceButton } from "./ConfirmPresenceButton";
import {
  calendarDate,
  dayOfMonth,
  formatTime,
  hourAt,
  weekdayLabel,
  weekdayOf,
} from "@/shared/lib/datetime";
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

  const cells = useMemo(() => {
    const grouped = new Map<string, Appointment[]>();

    for (const appointment of appointments) {
      const key = `${calendarDate(appointment.scheduled_at, timeZone)}|${hourAt(appointment.scheduled_at, timeZone)}`;
      const current = grouped.get(key);

      if (current) current.push(appointment);
      else grouped.set(key, [appointment]);
    }

    return grouped;
  }, [appointments, timeZone]);

  const hours = useMemo(
    () =>
      agendaHours(
        settings?.business_hours,
        days.map(weekdayOf),
        appointments.map((a) => hourAt(a.scheduled_at, timeZone)),
      ),
    [settings?.business_hours, days, appointments, timeZone],
  );

  function appointmentsAt(day: string, hour: number) {
    return cells.get(`${day}|${hour}`) ?? [];
  }

  return (
    <>
      <div className={cn(CARD_FRAME, "hidden overflow-x-auto lg:block")}>
        <div
          className="grid min-w-180"
          style={{ gridTemplateColumns: `72px repeat(${days.length}, minmax(0, 1fr))` }}
        >
          <div className="sticky left-0 z-10 border-b border-neutral-200 bg-neutral-50" />
          {days.map((day) => (
            <div
              key={day}
              aria-current={day === today ? "date" : undefined}
              className={cn(
                "border-b border-l border-neutral-200 px-3 py-2 text-center",
                day === today ? "bg-primary-50" : "bg-neutral-50",
              )}
            >
              <div className="text-caption">{weekdayLabel(day)}</div>
              <div
                className={cn(
                  "text-h2",
                  day === today ? "text-primary-800" : "text-neutral-800",
                )}
              >
                {dayOfMonth(day)}
              </div>
            </div>
          ))}

          {hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="border-b border-neutral-100 px-2 py-2 text-right text-caption">
                {String(hour).padStart(2, "0")}:00
              </div>
              {days.map((day) => {
                const cell = appointmentsAt(day, hour);
                const cellClass = "min-h-14 border-b border-l border-neutral-100 p-1";

                if (cell.length === 0) {
                  if (!onSelectSlot) return <div key={day + hour} className={cellClass} />;

                  return (
                    <button
                      key={day + hour}
                      type="button"
                      aria-label={`Criar agendamento em ${day} às ${String(hour).padStart(2, "0")}:00`}
                      onClick={() => onSelectSlot({ date: day, time: `${String(hour).padStart(2, "0")}:00` })}
                      className={cn(cellClass, "text-left hover:bg-neutral-50")}
                    />
                  );
                }

                return (
                  <div key={day + hour} className={cn(cellClass, "space-y-1")}>
                    {cell.map((a) => (
                      <LuxAppointmentBlock
                        key={a.id}
                        time={formatTime(a.scheduled_at, timeZone)}
                        patient={a.patient_name ?? "Paciente"}
                        service={[a.professional_name, a.room_name].filter(Boolean).join(" · ")}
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

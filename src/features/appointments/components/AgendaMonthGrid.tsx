"use client";

import { useMemo } from "react";
import { cn } from "@/shared/lib/utils";
import { CARD_FRAME, LuxStatusIcon, appointmentStatusTone } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { calendarDate, dayOfMonth, formatTime, weekdayLabel } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { fullDate } from "../lib/labels";

const VISIBLE_PER_DAY = 3;

interface AgendaMonthGridProps {
  days: string[];
  month: string;
  today: string;
  appointments: Appointment[];
  onSelectDay: (date: string) => void;
  onSelectAppointment: (appointment: Appointment) => void;
}

export function AgendaMonthGrid({
  days,
  month,
  today,
  appointments,
  onSelectDay,
  onSelectAppointment,
}: Readonly<AgendaMonthGridProps>) {
  const timeZone = useClinicTimezone();

  const byDay = useMemo(() => {
    const grouped = new Map<string, Appointment[]>();
    const sorted = [...appointments].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

    for (const appointment of sorted) {
      const key = calendarDate(appointment.scheduled_at, timeZone);
      const current = grouped.get(key);

      if (current) current.push(appointment);
      else grouped.set(key, [appointment]);
    }

    return grouped;
  }, [appointments, timeZone]);

  return (
    <div className={cn(CARD_FRAME, "overflow-x-auto")}>
      <div className="grid min-w-180 grid-cols-7">
        {days.slice(0, 7).map((day) => (
          <div
            key={day}
            className="border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-caption"
          >
            {weekdayLabel(day)}
          </div>
        ))}

        {days.map((day, index) => {
          const items = byDay.get(day) ?? [];
          const hidden = items.length - VISIBLE_PER_DAY;
          const outside = day.slice(0, 7) !== month;

          return (
            <div
              key={day}
              className={cn(
                "min-h-28 space-y-1 border-b border-neutral-100 p-1.5",
                index % 7 !== 0 && "border-l",
                outside && "bg-neutral-50",
              )}
            >
              <button
                type="button"
                aria-label={`Ver o dia ${fullDate(day)}`}
                aria-current={day === today ? "date" : undefined}
                onClick={() => onSelectDay(day)}
                className={cn(
                  "lux-num flex size-7 items-center justify-center rounded-full text-body-sm hover:bg-neutral-100",
                  day === today && "bg-primary-600 text-white hover:bg-primary-800",
                  day !== today && (outside ? "text-neutral-600" : "text-neutral-800"),
                )}
              >
                {dayOfMonth(day)}
              </button>

              {items.slice(0, VISIBLE_PER_DAY).map((appointment) => {
                const tone = appointmentStatusTone(appointment.status);

                return (
                  <button
                    key={appointment.id}
                    type="button"
                    onClick={() => onSelectAppointment(appointment)}
                    className={cn(
                      "flex w-full items-center gap-1 rounded-sm px-1 py-0.5 text-left text-xs",
                      "transition-shadow duration-(--dur-fast) hover:shadow-card",
                      tone.surface,
                    )}
                  >
                    <LuxStatusIcon status={appointment.status} />
                    <span className="lux-num shrink-0">
                      {formatTime(appointment.scheduled_at, timeZone)}
                    </span>
                    <span className="sr-only">{tone.label}</span>
                    <span className={cn("truncate", tone.name)}>
                      {appointment.patient_name ?? "Paciente"}
                    </span>
                  </button>
                );
              })}

              {hidden > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectDay(day)}
                  className="px-1 text-body-sm text-action hover:underline"
                >
                  +{hidden} {hidden === 1 ? "agendamento" : "agendamentos"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

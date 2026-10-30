"use client";

import { CalendarPlus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button, LuxEmptyState } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useAppointmentsByDay } from "../hooks/useAppointmentsByDay";
import { fullDate } from "../lib/labels";
import { AgendaListCard } from "./AgendaListCard";

interface AgendaMonthListProps {
  days: string[];
  month: string;
  today: string;
  appointments: Appointment[];
  onSelectAppointment: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
  onCreate?: () => void;
}

export function AgendaMonthList({
  days,
  month,
  today,
  appointments,
  onSelectAppointment,
  onConfirmPresence,
  confirmingIds,
  onCreate,
}: Readonly<AgendaMonthListProps>) {
  const byDay = useAppointmentsByDay(appointments);
  const busyDays = days.filter((day) => day.slice(0, 7) === month && byDay.has(day));

  if (busyDays.length === 0) {
    return (
      <div className="md:hidden">
        <LuxEmptyState
          title="Sem agendamentos"
          message="Nenhum agendamento neste mês."
          action={
            onCreate && (
              <Button onClick={onCreate}>
                <CalendarPlus className="size-4" />
                Novo agendamento
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 md:hidden">
      {busyDays.map((day) => (
        <section key={day} aria-labelledby={`agenda-day-${day}`} className="flex flex-col gap-2">
          <h2
            id={`agenda-day-${day}`}
            aria-current={day === today ? "date" : undefined}
            className={cn(
              "text-body-sm font-semibold",
              day === today ? "text-primary-800" : "text-neutral-800",
            )}
          >
            {fullDate(day)}
          </h2>
          {byDay.get(day)?.map((appointment) => (
            <AgendaListCard
              key={appointment.id}
              appointment={appointment}
              onSelect={onSelectAppointment}
              onConfirmPresence={onConfirmPresence}
              confirmingIds={confirmingIds}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

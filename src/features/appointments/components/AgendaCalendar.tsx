"use client";

import type { Appointment } from "@/shared/types/appointment";
import type { LookupOption } from "@/shared/api/lookups";
import type { AgendaRange } from "../lib/period";
import { AgendaGrid } from "./AgendaGrid";
import { AgendaMonthGrid } from "./AgendaMonthGrid";
import { AgendaMonthList } from "./AgendaMonthList";
import { AgendaWeekGrid } from "./AgendaWeekGrid";
import type { AppointmentPrefill } from "./NewAppointmentDrawer";

interface AgendaCalendarProps {
  range: AgendaRange;
  date: string;
  days: string[];
  today: string;
  appointments: Appointment[];
  professionals: LookupOption[];
  onSelectSlot?: (prefill: AppointmentPrefill) => void;
  onSelectDay: (date: string) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
  onCreate?: () => void;
}

export function AgendaCalendar({
  range,
  date,
  days,
  today,
  appointments,
  professionals,
  onSelectSlot,
  onSelectDay,
  onSelectAppointment,
  onConfirmPresence,
  confirmingIds,
  onCreate,
}: Readonly<AgendaCalendarProps>) {
  if (range === "month") {
    return (
      <>
        <AgendaMonthGrid
          days={days}
          month={date.slice(0, 7)}
          today={today}
          appointments={appointments}
          onSelectDay={onSelectDay}
          onSelectAppointment={onSelectAppointment}
        />
        <AgendaMonthList
          days={days}
          month={date.slice(0, 7)}
          today={today}
          appointments={appointments}
          onSelectAppointment={onSelectAppointment}
          onConfirmPresence={onConfirmPresence}
          confirmingIds={confirmingIds}
          onCreate={onCreate}
        />
      </>
    );
  }

  if (range === "week") {
    return (
      <AgendaWeekGrid
        days={days}
        today={today}
        appointments={appointments}
        onSelectSlot={onSelectSlot}
        onSelectAppointment={onSelectAppointment}
        onConfirmPresence={onConfirmPresence}
        confirmingIds={confirmingIds}
      />
    );
  }

  return (
    <AgendaGrid
      date={date}
      today={today}
      appointments={appointments}
      professionals={professionals}
      onSelectSlot={onSelectSlot}
      onSelectAppointment={onSelectAppointment}
      onConfirmPresence={onConfirmPresence}
      confirmingIds={confirmingIds}
    />
  );
}

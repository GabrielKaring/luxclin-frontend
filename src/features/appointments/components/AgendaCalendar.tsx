"use client";

import type { Appointment } from "@/shared/types/appointment";
import type { LookupOption } from "@/shared/api/lookups";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import { LuxListSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import type { AgendaRange } from "../lib/period";
import type { FilterOptionsQuery } from "./AgendaFilterSelect";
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
  professionalOptions?: FilterOptionsQuery;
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
  professionalOptions,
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

  if (professionalOptions?.isPending) {
    return <LuxListSkeleton label="Carregando os profissionais" rows={8} />;
  }

  if (professionalOptions?.isError && !professionalOptions.data) {
    const { error, isFetching, refetch } = professionalOptions;

    return (
      <LuxLoadFailed
        title="Não foi possível carregar os profissionais"
        message={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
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

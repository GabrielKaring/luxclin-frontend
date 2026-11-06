import { useMemo } from "react";
import type { Appointment } from "@/shared/types/appointment";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

export function useAppointmentsByDay(appointments: Appointment[]): Map<string, Appointment[]> {
  const timeZone = useClinicTimezone();

  return useMemo(() => {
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
}

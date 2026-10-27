import type { Appointment } from "@/shared/types/appointment";

export type MyDayGroupKey = "in_progress" | "upcoming" | "completed" | "missed";

export interface MyDayGroup {
  key: MyDayGroupKey;
  title: string;
  appointments: Appointment[];
}

const GROUPS: readonly { key: MyDayGroupKey; title: string; statuses: Appointment["status"][] }[] = [
  { key: "in_progress", title: "Em atendimento", statuses: ["in_progress"] },
  { key: "upcoming", title: "A seguir", statuses: ["scheduled", "confirmed"] },
  { key: "completed", title: "Concluídos", statuses: ["completed"] },
  { key: "missed", title: "Faltas e cancelados", statuses: ["cancelled", "no_show"] },
];

const OPEN_STATUSES = new Set<Appointment["status"]>(["scheduled", "confirmed"]);

function startsAt(appointment: Appointment): number {
  return new Date(appointment.scheduled_at).getTime();
}

export function groupMyDay(appointments: readonly Appointment[]): MyDayGroup[] {
  const byTime = [...appointments].sort((left, right) => startsAt(left) - startsAt(right));

  return GROUPS.map(({ key, title, statuses }) => ({
    key,
    title,
    appointments: byTime.filter((appointment) => statuses.includes(appointment.status)),
  })).filter((group) => group.appointments.length > 0);
}

export function isLate(appointment: Appointment, now: number): boolean {
  return OPEN_STATUSES.has(appointment.status) && startsAt(appointment) < now;
}

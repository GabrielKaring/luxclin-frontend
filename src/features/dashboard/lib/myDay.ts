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

function byStart(appointments: readonly Appointment[]): Appointment[] {
  return [...appointments].sort((left, right) => startsAt(left) - startsAt(right));
}

export function groupMyDay(appointments: readonly Appointment[]): MyDayGroup[] {
  const byTime = byStart(appointments);

  return GROUPS.map(({ key, title, statuses }) => ({
    key,
    title,
    appointments: byTime.filter((appointment) => statuses.includes(appointment.status)),
  })).filter((group) => group.appointments.length > 0);
}

export function isLate(appointment: Appointment, now: number): boolean {
  return OPEN_STATUSES.has(appointment.status) && startsAt(appointment) < now;
}

export interface MyDayHeroPick {
  eyebrow: "Agora" | "A seguir";
  appointment: Appointment;
}

export function pickHero(appointments: readonly Appointment[]): MyDayHeroPick | null {
  const byTime = byStart(appointments);
  const current = byTime.find((appointment) => appointment.status === "in_progress");
  if (current) return { eyebrow: "Agora", appointment: current };

  const next = byTime.find((appointment) => OPEN_STATUSES.has(appointment.status));

  return next ? { eyebrow: "A seguir", appointment: next } : null;
}

export type MyDayActionKind = "start" | "continue" | "record";

export interface MyDayPermissions {
  checkIn: boolean;
  openRecord: boolean;
}

export function actionKind(
  appointment: Appointment,
  permissions: MyDayPermissions,
): MyDayActionKind | null {
  if (OPEN_STATUSES.has(appointment.status)) return permissions.checkIn ? "start" : null;
  if (!permissions.openRecord) return null;
  if (appointment.status === "in_progress") return "continue";

  return appointment.status === "completed" ? "record" : null;
}

export function sessionHref(id: string): string {
  return `/appointments/${encodeURIComponent(id)}/session`;
}

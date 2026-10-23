import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ACTOR_KINDS,
  type ActivityAction,
  type ActivityActor,
  type ActivityActorKind,
  type AppointmentActivityEntry,
} from "@/shared/types/dashboard";
import { initials } from "@/shared/lib/utils";
import { DashboardPayloadError } from "./errors";

const ACTION_LABELS: Record<ActivityAction, string> = {
  created: "agendou",
  rescheduled: "reagendou",
  confirmed: "confirmou",
  checked_in: "fez o check-in de",
  completed: "concluiu o atendimento de",
  cancelled: "cancelou",
  no_show: "registrou falta de",
};

const SYSTEM_ACTOR = "Sistema";
const UNNAMED_ACTOR = "Alguém da equipe";
const REMOVED_CLIENT = "Paciente removido";
export const REMOVED_PROCEDURE = "Procedimento removido";

function isAction(value: unknown): value is ActivityAction {
  return ACTIVITY_ACTIONS.includes(value as ActivityAction);
}

function isActorKind(value: unknown): value is ActivityActorKind {
  return ACTIVITY_ACTOR_KINDS.includes(value as ActivityActorKind);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function filledText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function isInstant(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function normalizeEntry(entry: unknown): AppointmentActivityEntry | null {
  if (!isRecord(entry) || !isRecord(entry.actor) || !isRecord(entry.appointment)) return null;

  const { actor, appointment } = entry;

  if (typeof entry.id !== "number" || !isInstant(entry.occurred_at)) return null;
  if (!isAction(entry.action) || !isActorKind(actor.kind)) return null;
  if (typeof appointment.id !== "string" || appointment.id === "") return null;
  if (!isInstant(appointment.starts_at)) return null;

  return {
    id: entry.id,
    occurred_at: entry.occurred_at,
    actor: { kind: actor.kind, name: filledText(actor.name) },
    action: entry.action,
    appointment: {
      id: appointment.id,
      starts_at: appointment.starts_at,
      client_name: filledText(appointment.client_name),
      procedure_name: filledText(appointment.procedure_name),
    },
  };
}

export function normalizeDashboardActivity(data: unknown): AppointmentActivityEntry[] {
  if (!Array.isArray(data)) throw new DashboardPayloadError("a atividade recente");

  return data
    .map(normalizeEntry)
    .filter((entry): entry is AppointmentActivityEntry => entry !== null);
}

export type ActorMark = { kind: "initials"; name: string } | { kind: "system" } | { kind: "team" };

export function actorMark(actor: ActivityActor): ActorMark {
  if (actor.kind === "system") return { kind: "system" };

  return actor.name && initials(actor.name) ? { kind: "initials", name: actor.name } : { kind: "team" };
}

function actorLabel(actor: ActivityActor): string {
  const mark = actorMark(actor);

  if (mark.kind === "system") return SYSTEM_ACTOR;

  return mark.kind === "initials" ? mark.name : UNNAMED_ACTOR;
}

export function activitySentence(entry: AppointmentActivityEntry): string {
  const client = entry.appointment.client_name ?? REMOVED_CLIENT;

  return `${actorLabel(entry.actor)} ${ACTION_LABELS[entry.action]} ${client}`;
}

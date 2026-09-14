import { toAppointmentStatus } from "@/shared/types/appointment";
import type {
  AppointmentStatusCounts,
  ClinicDashboard,
  ClinicResourceType,
  InactiveResource,
  ProfessionalDashboard,
  UpcomingAppointment,
} from "@/shared/types/dashboard";
import { DashboardPayloadError } from "./errors";

function record(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new DashboardPayloadError(field);
  }

  return value as Record<string, unknown>;
}

function list(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new DashboardPayloadError(field);

  return value;
}

function count(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new DashboardPayloadError(field);
  }

  return value;
}

function text(value: unknown, field: string): string {
  if (typeof value !== "string" || value === "") throw new DashboardPayloadError(field);

  return value;
}

export function normalizeStatusCounts(byStatus: unknown): AppointmentStatusCounts {
  const counts = record(byStatus, "os status do dia");
  const status = (key: string) =>
    counts[key] === undefined ? 0 : count(counts[key], `o total de "${key}"`);

  return {
    scheduled: status("pending"),
    confirmed: status("confirmed"),
    in_progress: status("in_progress"),
    completed: status("completed"),
    cancelled: status("cancelled"),
    no_show: status("no_show"),
  };
}

const RESOURCE_TYPES = new Set<string>(["room", "equipment", "procedure"]);

function isResourceType(type: string): type is ClinicResourceType {
  return RESOURCE_TYPES.has(type);
}

function normalizeInactiveResource(resource: unknown): InactiveResource {
  const data = record(resource, "um recurso desativado");
  const type = text(data.type, "o tipo de um recurso desativado");

  return {
    type: isResourceType(type) ? type : "unknown",
    id: text(data.id, "o identificador de um recurso desativado"),
    name: text(data.name, "o nome de um recurso desativado"),
  };
}

function normalizeToday(today: unknown): ClinicDashboard["today"] {
  const data = record(today, "os indicadores do dia");

  return {
    date: text(data.date, "a data do dia"),
    total: count(data.total, "o total do dia"),
    by_status: normalizeStatusCounts(data.by_status),
  };
}

function normalizeMonth(month: unknown): ClinicDashboard["month"] {
  const data = record(month, "os indicadores do mês");

  return {
    period: text(data.period, "o período do mês"),
    procedures_completed: count(data.procedures_completed, "os procedimentos do mês"),
  };
}

export function normalizeClinicDashboard(data: unknown): ClinicDashboard {
  const payload = record(data, "o painel da clínica");

  return {
    today: normalizeToday(payload.today),
    month: normalizeMonth(payload.month),
    inactive_resources: list(payload.inactive_resources, "os recursos desativados").map(
      normalizeInactiveResource,
    ),
  };
}

function namedEntity(value: unknown, entity: string): string | null {
  if (value === null || value === undefined) return null;

  const data = record(value, `o ${entity} de um atendimento`);

  return text(data.name, `o nome do ${entity} de um atendimento`);
}

function normalizeUpcoming(appointment: unknown): UpcomingAppointment {
  const data = record(appointment, "um atendimento da lista");

  return {
    id: text(data.id, "o identificador de um atendimento"),
    starts_at: text(data.starts_at, "o início de um atendimento"),
    ends_at: text(data.ends_at, "o fim de um atendimento"),
    status: toAppointmentStatus(text(data.status, "o status de um atendimento")),
    client_name: namedEntity(data.client, "paciente"),
    procedure_name: namedEntity(data.procedure, "procedimento"),
  };
}

export function normalizeProfessionalDashboard(data: unknown): ProfessionalDashboard {
  const payload = record(data, "o painel do profissional");

  return {
    today: normalizeToday(payload.today),
    upcoming: list(payload.upcoming, "os próximos atendimentos").map(normalizeUpcoming),
    month: normalizeMonth(payload.month),
  };
}

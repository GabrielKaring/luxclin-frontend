import type {
  AppointmentStatusCounts,
  ClinicDashboard,
  ClinicMonth,
  DashboardComparison,
  DashboardMonth,
  DashboardOccupancy,
  DashboardRevenue,
  MonthComparison,
  MonthNoShow,
  NoShowComparison,
  OccupancyComparison,
  RoomOccupancy,
  ClinicResourceType,
  InactiveResource,
  ProfessionalDashboard,
  ProfessionalMonth,
  ProfessionalToday,
} from "@/shared/types/dashboard";
import { decimalAmount } from "@/shared/lib/decimal-amount";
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

function optionalCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeComparison(comparison: unknown): DashboardComparison | null {
  if (typeof comparison !== "object" || comparison === null) return null;

  const data = comparison as Record<string, unknown>;
  const total = optionalCount(data.total);
  const delta = optionalCount(data.delta);

  if (typeof data.date !== "string" || total === null || delta === null) return null;

  return {
    date: data.date,
    total,
    by_status: normalizeStatusCounts(data.by_status),
    delta,
    delta_percent: optionalCount(data.delta_percent),
  };
}

function normalizeRoomOccupancy(room: unknown): RoomOccupancy | null {
  if (typeof room !== "object" || room === null) return null;

  const data = room as Record<string, unknown>;

  if (typeof data.id !== "string" || typeof data.name !== "string") return null;

  return {
    id: data.id,
    name: data.name,
    rate: optionalCount(data.rate),
    busy_minutes: optionalCount(data.busy_minutes) ?? 0,
  };
}

function normalizeOccupancyComparison(comparison: unknown): OccupancyComparison | null {
  if (typeof comparison !== "object" || comparison === null) return null;

  const data = comparison as Record<string, unknown>;

  if (typeof data.date !== "string") return null;

  return {
    date: data.date,
    rate: optionalCount(data.rate),
    delta_points: optionalCount(data.delta_points),
  };
}

function normalizeOccupancy(occupancy: unknown): DashboardOccupancy | null {
  if (typeof occupancy !== "object" || occupancy === null) return null;

  const data = occupancy as Record<string, unknown>;

  return {
    rate: optionalCount(data.rate),
    busy_minutes: optionalCount(data.busy_minutes) ?? 0,
    available_minutes: optionalCount(data.available_minutes) ?? 0,
    rooms: Array.isArray(data.rooms)
      ? data.rooms.map(normalizeRoomOccupancy).filter((room): room is RoomOccupancy => room !== null)
      : [],
    comparison: normalizeOccupancyComparison(data.comparison),
  };
}

function optionalAmount(value: unknown): number | null {
  return decimalAmount(value) ?? optionalCount(value);
}

function normalizeRevenue(revenue: unknown): DashboardRevenue | null {
  if (typeof revenue !== "object" || revenue === null) return null;

  const data = revenue as Record<string, unknown>;
  const today = optionalAmount(data.today);

  if (today === null) return null;

  return {
    today,
    previous: optionalAmount(data.previous) ?? 0,
    delta_percent: optionalCount(data.delta_percent),
  };
}

function normalizeToday(today: unknown): ClinicDashboard["today"] {
  const data = record(today, "os indicadores do dia");

  return {
    date: text(data.date, "a data do dia"),
    total: count(data.total, "o total do dia"),
    by_status: normalizeStatusCounts(data.by_status),
    comparison: normalizeComparison(data.comparison),
    occupancy: normalizeOccupancy(data.occupancy),
    revenue: normalizeRevenue(data.revenue),
  };
}

function normalizeMonth(month: unknown): DashboardMonth {
  const data = record(month, "os indicadores do mês");

  return {
    period: text(data.period, "o período do mês"),
    procedures_completed: count(data.procedures_completed, "os procedimentos do mês"),
  };
}

function normalizeMonthComparison(comparison: unknown): MonthComparison | null {
  if (typeof comparison !== "object" || comparison === null) return null;

  const data = comparison as Record<string, unknown>;
  const procedures = optionalCount(data.procedures_completed);

  if (typeof data.period !== "string" || procedures === null) return null;

  return {
    period: data.period,
    procedures_completed: procedures,
    delta_percent: optionalCount(data.delta_percent),
  };
}

function optionalTally(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function normalizeNoShowComparison(comparison: unknown): NoShowComparison | null {
  if (typeof comparison !== "object" || comparison === null) return null;

  const data = comparison as Record<string, unknown>;
  const total = optionalTally(data.count);

  if (typeof data.period !== "string" || total === null) return null;

  return {
    period: data.period,
    count: total,
    amount: decimalAmount(data.amount),
    delta_percent: optionalCount(data.delta_percent),
  };
}

function normalizeNoShow(noShow: unknown): MonthNoShow | null {
  if (typeof noShow !== "object" || noShow === null) return null;

  const data = noShow as Record<string, unknown>;
  const total = optionalTally(data.count);

  if (total === null) return null;

  return {
    count: total,
    amount: decimalAmount(data.amount),
    comparison: normalizeNoShowComparison(data.comparison),
  };
}

function normalizeClinicMonth(month: unknown): ClinicMonth {
  const data = record(month, "os indicadores do mês");

  return {
    ...normalizeMonth(month),
    comparison: normalizeMonthComparison(data.comparison),
    conflicts_blocked: optionalTally(data.conflicts_blocked),
    no_show: normalizeNoShow(data.no_show),
  };
}

export function normalizeClinicDashboard(data: unknown): ClinicDashboard {
  const payload = record(data, "o painel da clínica");

  return {
    today: normalizeToday(payload.today),
    month: normalizeClinicMonth(payload.month),
    inactive_resources: list(payload.inactive_resources, "os recursos desativados").map(
      normalizeInactiveResource,
    ),
  };
}

function normalizeProfessionalToday(today: unknown): ProfessionalToday {
  const data = record(today, "os indicadores do dia");

  return {
    date: text(data.date, "a data do dia"),
    total: count(data.total, "o total do dia"),
    by_status: normalizeStatusCounts(data.by_status),
    commission_amount: decimalAmount(data.commission_amount),
  };
}

function normalizeProfessionalMonth(month: unknown): ProfessionalMonth {
  const data = record(month, "os indicadores do mês");

  return {
    ...normalizeMonth(month),
    commission_amount: decimalAmount(data.commission_amount),
  };
}

export function normalizeProfessionalDashboard(data: unknown): ProfessionalDashboard {
  const payload = record(data, "o painel do profissional");

  return {
    today: normalizeProfessionalToday(payload.today),
    month: normalizeProfessionalMonth(payload.month),
  };
}

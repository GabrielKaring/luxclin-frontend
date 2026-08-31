import { toAppointmentStatus } from "@/shared/types/appointment";
import type {
  AppointmentStatusCounts,
  ClinicDashboard,
  ClinicResourceType,
  InactiveResource,
  ProfessionalDashboard,
  UpcomingAppointment,
} from "@/shared/types/dashboard";

export interface ApiUpcomingAppointment {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  client: { id: string; name: string } | null;
  procedure: { id: string; name: string } | null;
}

export interface ApiInactiveResource {
  type: string;
  id: string;
  name: string;
}

export interface ApiDashboardToday {
  date: string;
  total: number;
  by_status: Record<string, number>;
}

export interface ApiDashboardMonth {
  period: string;
  procedures_completed: number;
}

export interface ApiClinicDashboard {
  today: ApiDashboardToday;
  month: ApiDashboardMonth;
  inactive_resources: ApiInactiveResource[];
}

export interface ApiProfessionalDashboard {
  today: ApiDashboardToday;
  upcoming: ApiUpcomingAppointment[];
  month: ApiDashboardMonth;
}

export function normalizeStatusCounts(byStatus: Record<string, number>): AppointmentStatusCounts {
  const count = (key: string) => byStatus[key] ?? 0;

  return {
    scheduled: count("pending"),
    confirmed: count("confirmed"),
    in_progress: count("in_progress"),
    completed: count("completed"),
    cancelled: count("cancelled"),
    no_show: count("no_show"),
  };
}

const RESOURCE_TYPES = new Set<string>(["room", "equipment", "procedure"]);

function isResourceType(type: string): type is ClinicResourceType {
  return RESOURCE_TYPES.has(type);
}

function normalizeInactiveResource(resource: ApiInactiveResource): InactiveResource {
  return {
    type: isResourceType(resource.type) ? resource.type : "unknown",
    id: resource.id,
    name: resource.name,
  };
}

export function normalizeClinicDashboard(data: ApiClinicDashboard): ClinicDashboard {
  return {
    today: {
      date: data.today.date,
      total: data.today.total,
      by_status: normalizeStatusCounts(data.today.by_status),
    },
    month: {
      period: data.month.period,
      procedures_completed: data.month.procedures_completed,
    },
    inactive_resources: data.inactive_resources.map(normalizeInactiveResource),
  };
}

function normalizeUpcoming(appointment: ApiUpcomingAppointment): UpcomingAppointment {
  return {
    id: appointment.id,
    starts_at: appointment.starts_at,
    ends_at: appointment.ends_at,
    status: toAppointmentStatus(appointment.status),
    client_name: appointment.client?.name ?? null,
    procedure_name: appointment.procedure?.name ?? null,
  };
}

export function normalizeProfessionalDashboard(
  data: ApiProfessionalDashboard,
): ProfessionalDashboard {
  return {
    today: {
      date: data.today.date,
      total: data.today.total,
      by_status: normalizeStatusCounts(data.today.by_status),
    },
    upcoming: data.upcoming.map(normalizeUpcoming),
    month: {
      period: data.month.period,
      procedures_completed: data.month.procedures_completed,
    },
  };
}

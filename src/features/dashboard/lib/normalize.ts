import { toAppointmentStatus } from "@/shared/types/appointment";
import type {
  AppointmentStatusCounts,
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

export interface ApiProfessionalDashboard {
  today: {
    date: string;
    total: number;
    by_status: Record<string, number>;
  };
  upcoming: ApiUpcomingAppointment[];
  month: {
    period: string;
    procedures_completed: number;
  };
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

import type { Appointment } from "./appointment";

export type AppointmentStatusCounts = Record<Appointment["status"], number>;

export interface DashboardToday {
  date: string;
  total: number;
  by_status: AppointmentStatusCounts;
}

export interface DashboardMonth {
  period: string;
  procedures_completed: number;
}

export interface UpcomingAppointment {
  id: string;
  starts_at: string;
  ends_at: string;
  status: Appointment["status"];
  client_name: string | null;
  procedure_name: string | null;
}

export interface ProfessionalDashboard {
  today: DashboardToday;
  upcoming: UpcomingAppointment[];
  month: DashboardMonth;
}

export type ClinicResourceType = "room" | "equipment" | "procedure";

export interface InactiveResource {
  type: ClinicResourceType | "unknown";
  id: string;
  name: string;
}

export interface ClinicDashboard {
  today: DashboardToday;
  month: DashboardMonth;
  inactive_resources: InactiveResource[];
}

import type { Appointment } from "./appointment";

export type AppointmentStatusCounts = Record<Appointment["status"], number>;

export interface DashboardComparison {
  date: string;
  total: number;
  by_status: AppointmentStatusCounts;
  delta: number;
  delta_percent: number | null;
}

export interface RoomOccupancy {
  id: string;
  name: string;
  rate: number | null;
  busy_minutes: number;
}

export interface DashboardOccupancy {
  rate: number | null;
  busy_minutes: number;
  available_minutes: number;
  rooms: RoomOccupancy[];
}

export interface DashboardRevenue {
  today: number;
  previous: number;
  delta_percent: number | null;
}

export interface DashboardToday {
  date: string;
  total: number;
  by_status: AppointmentStatusCounts;
}

export interface ClinicToday extends DashboardToday {
  comparison: DashboardComparison | null;
  occupancy: DashboardOccupancy | null;
  revenue: DashboardRevenue | null;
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
  today: ClinicToday;
  month: DashboardMonth;
  inactive_resources: InactiveResource[];
}

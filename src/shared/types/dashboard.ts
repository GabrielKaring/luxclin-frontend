import type { Appointment } from "./appointment";

export type AppointmentStatusCounts = Record<Appointment["status"], number>;

export interface ProfessionalDashboardToday {
  date: string;
  total: number;
  by_status: AppointmentStatusCounts;
}

export interface ProfessionalDashboardMonth {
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
  today: ProfessionalDashboardToday;
  upcoming: UpcomingAppointment[];
  month: ProfessionalDashboardMonth;
}

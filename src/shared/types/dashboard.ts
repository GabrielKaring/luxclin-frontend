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

export interface OccupancyComparison {
  date: string;
  rate: number | null;
  delta_points: number | null;
}

export interface DashboardOccupancy {
  rate: number | null;
  busy_minutes: number;
  available_minutes: number;
  rooms: RoomOccupancy[];
  comparison: OccupancyComparison | null;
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

export interface MonthComparison {
  period: string;
  procedures_completed: number;
  delta_percent: number | null;
}

export interface NoShowComparison {
  period: string;
  count: number;
  amount: number | null;
  delta_percent: number | null;
}

export interface MonthNoShow {
  count: number;
  amount: number | null;
  comparison: NoShowComparison | null;
}

export interface ClinicMonth extends DashboardMonth {
  comparison: MonthComparison | null;
  conflicts_blocked: number | null;
  no_show: MonthNoShow | null;
}

export interface ProfessionalToday extends DashboardToday {
  commission_amount: number | null;
}

export interface ProfessionalMonth extends DashboardMonth {
  commission_amount: number | null;
}

export interface ProfessionalDashboard {
  today: ProfessionalToday;
  month: ProfessionalMonth;
}

export type ClinicResourceType = "room" | "equipment" | "procedure";

export interface InactiveResource {
  type: ClinicResourceType | "unknown";
  id: string;
  name: string;
}

export interface ClinicDashboard {
  today: ClinicToday;
  month: ClinicMonth;
  inactive_resources: InactiveResource[];
}

export const ACTIVITY_ACTIONS = [
  "created",
  "rescheduled",
  "confirmed",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const ACTIVITY_ACTOR_KINDS = ["system", "client", "staff"] as const;

export type ActivityActorKind = (typeof ACTIVITY_ACTOR_KINDS)[number];

export interface ActivityActor {
  kind: ActivityActorKind;
  name: string | null;
}

export interface ActivityAppointment {
  id: string;
  starts_at: string;
  client_name: string | null;
  procedure_name: string | null;
}

export interface AppointmentActivityEntry {
  id: number;
  occurred_at: string;
  actor: ActivityActor;
  action: ActivityAction;
  appointment: ActivityAppointment;
}

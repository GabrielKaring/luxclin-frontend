export type Gender = "male" | "female" | "other";

export interface Client {
  id: string;
  full_name: string;
  cpf: string | null;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  age: number | null;
  gender: Gender | null;
  notes: string | null;
  guardian_name: string | null;
  guardian_cpf: string | null;
  is_active: boolean;
  is_vip: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientListItem extends Client {
  completed_sessions: number;
  last_visit: string | null;
  is_new: boolean;
}

export interface ClientSummary {
  completed_sessions: number;
  first_visit: string | null;
  last_visit: string | null;
  next_appointment: string | null;
  total_investment: number | null;
}

export type ClientAppointmentStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export interface ClientAppointment {
  id: string;
  status: ClientAppointmentStatus;
  starts_at: string;
  ends_at: string;
  price: string | null;
  procedure?: { id: string; name: string };
  professional?: { id: string; name: string };
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PaginatedClients {
  data: ClientListItem[];
  meta: PaginationMeta;
}

export interface PaginatedClientAppointments {
  data: ClientAppointment[];
  meta: PaginationMeta;
}

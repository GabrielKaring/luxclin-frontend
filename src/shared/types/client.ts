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
  created_at: string;
  updated_at: string;
}

export interface ClientAppointment {
  id: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
  starts_at: string;
  ends_at: string;
  price: string;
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
  data: Client[];
  meta: PaginationMeta;
}

export interface PaginatedClientAppointments {
  data: ClientAppointment[];
  meta: PaginationMeta;
}

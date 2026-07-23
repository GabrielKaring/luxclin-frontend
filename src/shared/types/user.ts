export interface User {
  id: string;
  name: string;
  email: string;
  clinic_id: string;
  roles: string[];
  is_active: boolean;
  pending_activation: boolean;
  email_verified_at: string | null;
  created_at: string;
}

export type UserRole = "admin" | "professional" | "receptionist" | "client";

// Papéis de usuário de equipe, geridos na administração — não inclui o cliente do portal.
export type StaffRole = Exclude<UserRole, "client">;

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
  client: "Cliente",
};

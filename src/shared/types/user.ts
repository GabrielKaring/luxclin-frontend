export interface Usuario {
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

export type UsuarioRole = "admin" | "professional" | "receptionist";

export const ROLE_LABELS: Record<UsuarioRole, string> = {
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
};

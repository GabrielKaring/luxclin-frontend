export interface User {
  id: string;
  name: string;
  email: string;
  clinic_id: string;
  roles: string[];
  permissions: string[];
  is_active: boolean;
  is_professional: boolean;
  pending_activation: boolean;
  email_verified_at: string | null;
  pending_email?: string | null;
  created_at: string;
}

export type UserRole = "owner" | "admin" | "professional" | "receptionist" | "client";

export type StaffRole = Exclude<UserRole, "client">;

export type AssignableRole = Exclude<StaffRole, "owner">;

export const ASSIGNABLE_ROLES: readonly AssignableRole[] = [
  "admin",
  "professional",
  "receptionist",
];

export const STAFF_ROLES: readonly StaffRole[] = ["owner", ...ASSIGNABLE_ROLES];

export function toStaffRole(role: string | undefined): StaffRole {
  return isStaffRole(role) ? role : "professional";
}

export function isStaffRole(role: string | undefined): role is StaffRole {
  return STAFF_ROLES.includes(role as StaffRole);
}

export function isOwner(roles: string[] | undefined): boolean {
  return (roles ?? []).includes("owner");
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
  client: "Paciente",
};

export function roleLabel(role?: string): string {
  if (!role) return ROLE_LABELS.professional;

  return role in ROLE_LABELS ? ROLE_LABELS[role as UserRole] : role;
}

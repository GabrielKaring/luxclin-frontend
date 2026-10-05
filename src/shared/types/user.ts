export interface User {
  id: string;
  name: string;
  email: string;
  clinic_id: string;
  roles: string[];
  permissions: string[];
  is_active: boolean;
  pending_activation: boolean;
  email_verified_at: string | null;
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
  client: "Cliente",
};

export const PRIVILEGED_ROLES: UserRole[] = ["admin", "owner"];

export function hasPrivilegedRole(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => PRIVILEGED_ROLES.includes(role as UserRole));
}

export const SCHEDULING_ROLES: UserRole[] = ["admin", "owner", "receptionist"];

export function hasSchedulingRole(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => SCHEDULING_ROLES.includes(role as UserRole));
}

export const PATIENT_EDIT_ROLES: UserRole[] = ["owner", "admin", "receptionist"];

export function hasPatientEditRole(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => PATIENT_EDIT_ROLES.includes(role as UserRole));
}

export function isProfessionalOnly(roles: string[] | undefined): boolean {
  return (roles ?? []).includes("professional") && !hasSchedulingRole(roles);
}

export const MEDICAL_RECORDS_ROLES: UserRole[] = ["owner", "admin", "professional"];

export function hasMedicalRecordsRole(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => MEDICAL_RECORDS_ROLES.includes(role as UserRole));
}

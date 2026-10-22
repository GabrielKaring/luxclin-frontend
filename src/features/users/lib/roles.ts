import { ROLE_LABELS, type StaffRole } from "@/shared/types/user";

export function toRoleOptions(roles: readonly StaffRole[]) {
  return roles.map((role) => ({ value: role, label: ROLE_LABELS[role] }));
}

export function attendsPatients(role: StaffRole, isProfessional: boolean): boolean {
  return role === "professional" || (role === "owner" && isProfessional);
}

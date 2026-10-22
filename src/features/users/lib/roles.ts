import type { StaffRole } from "@/shared/types/user";

export function attendsPatients(role: StaffRole, isProfessional: boolean): boolean {
  return role === "professional" || (role === "owner" && isProfessional);
}

export function createsProfile(
  role: StaffRole,
  isProfessional: boolean,
  hasProfile: boolean,
): boolean {
  return !hasProfile && attendsPatients(role, isProfessional);
}

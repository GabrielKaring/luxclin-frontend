import { isOwner, toStaffRole, type StaffRole, type User } from "@/shared/types/user";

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

export function activeToggleOpensEdit(user: User): boolean {
  return createsProfile(toStaffRole(user.roles[0]), false, user.is_professional);
}

export function ownerEditBlocked(user: User, actorLoaded: boolean, actorIsOwner: boolean): boolean {
  return isOwner(user.roles) && (!actorLoaded || !actorIsOwner);
}

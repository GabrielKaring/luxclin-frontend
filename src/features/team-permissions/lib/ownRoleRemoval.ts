export function confirmsRemoval(
  actorRoles: readonly string[] | undefined,
  roleName: string,
  removesPermissions: boolean,
): boolean {
  if (!removesPermissions) return false;
  if (actorRoles === undefined) return true;

  return actorRoles.includes(roleName);
}

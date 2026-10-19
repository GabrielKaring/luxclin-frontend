import type { PermissionKey } from "@/shared/types/permission";

export function can(permissions: readonly string[] | undefined, key: PermissionKey): boolean {
  return (permissions ?? []).includes(key);
}

export function canAny(
  permissions: readonly string[] | undefined,
  keys: readonly PermissionKey[],
): boolean {
  return keys.some((key) => can(permissions, key));
}

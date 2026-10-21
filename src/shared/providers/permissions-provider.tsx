"use client";

import { createContext, useContext } from "react";
import { can, canAny } from "@/shared/lib/can";
import type { PermissionKey } from "@/shared/types/permission";

const PermissionsContext = createContext<readonly string[]>([]);

interface PermissionsProviderProps {
  permissions: readonly string[];
  children: React.ReactNode;
}

export function PermissionsProvider({ permissions, children }: Readonly<PermissionsProviderProps>) {
  return <PermissionsContext.Provider value={permissions}>{children}</PermissionsContext.Provider>;
}

export function useCan(key: PermissionKey): boolean {
  return can(useContext(PermissionsContext), key);
}

export function useCanAny(keys: readonly PermissionKey[]): boolean {
  return canAny(useContext(PermissionsContext), keys);
}

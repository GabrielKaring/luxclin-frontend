import type {
  PermissionMatrix,
  PermissionMatrixEntry,
  PermissionMatrixModule,
  PermissionMatrixRole,
} from "@/shared/types/permission";

export interface PermissionMatrixModulePayload {
  key: string;
  label: string;
  available?: boolean;
  required_plan?: string | null;
  permissions: PermissionMatrixEntry[];
}

export interface PermissionMatrixPayload {
  modules: PermissionMatrixModulePayload[];
  roles: PermissionMatrixRole[];
}

function toModule(module: PermissionMatrixModulePayload): PermissionMatrixModule {
  return {
    key: module.key,
    label: module.label,
    available: module.available !== false,
    requiredPlan: module.required_plan ?? null,
    permissions: module.permissions,
  };
}

export function toPermissionMatrix(payload: PermissionMatrixPayload): PermissionMatrix {
  return {
    modules: payload.modules.map(toModule),
    roles: payload.roles,
  };
}

export interface GrantedModule {
  key: string;
  label: string;
  permissions: PermissionMatrixEntry[];
}

export function grantedModules(matrix: PermissionMatrix, role: string): GrantedModule[] {
  const granted = new Set(matrix.roles.find((entry) => entry.name === role)?.permissions ?? []);

  return matrix.modules
    .filter((module) => module.available)
    .map((module) => ({
      key: module.key,
      label: module.label,
      permissions: module.permissions.filter((permission) => granted.has(permission.key)),
    }))
    .filter((module) => module.permissions.length > 0);
}

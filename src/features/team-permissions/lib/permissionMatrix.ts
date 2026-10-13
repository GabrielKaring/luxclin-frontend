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
    modules: payload.modules.filter((module) => module.key !== "billing").map(toModule),
    roles: payload.roles,
  };
}

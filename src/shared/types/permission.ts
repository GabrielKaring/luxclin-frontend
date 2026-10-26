export type PermissionKey =
  | "appointments.view-all"
  | "appointments.create"
  | "appointments.edit"
  | "appointments.check-in"
  | "appointments.view-own"
  | "medical-records.view"
  | "medical-records.create"
  | "medical-records.update"
  | "medical-records.full-access"
  | "patients.view"
  | "patients.create"
  | "patients.edit"
  | "patients.delete"
  | "patients.view-identity"
  | "patients.export"
  | "financial.view-reports"
  | "financial.view-own-commissions"
  | "dashboard.view"
  | "analytics.view"
  | "privacy.manage"
  | "resources.manage"
  | "settings.manage-services"
  | "settings.view-clinic"
  | "settings.manage-clinic"
  | "settings.manage-team"
  | "users.view"
  | "users.manage"
  | "professionals.view"
  | "professionals.manage";

export interface PermissionMatrixEntry {
  key: string;
  label: string;
}

export interface PermissionMatrixModule {
  key: string;
  label: string;
  available: boolean;
  requiredPlan: string | null;
  permissions: PermissionMatrixEntry[];
}

export interface PermissionMatrixRole {
  name: string;
  editable: boolean;
  permissions: string[];
}

export interface PermissionMatrix {
  modules: PermissionMatrixModule[];
  roles: PermissionMatrixRole[];
}

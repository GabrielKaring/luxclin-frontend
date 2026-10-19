export interface ClinicBusinessHour {
  weekday: number;
  is_open: boolean;
  opening_time: string | null;
  closing_time: string | null;
}

export interface FlaggedForReviewDay {
  weekday: number;
  count: number;
}

export interface ClinicAddress {
  zip_code: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
}

export interface ClinicNotifications {
  appointment_reminder: boolean;
  appointment_confirmation: boolean;
  schedule_review: boolean;
}

export interface ClinicSettings {
  id: string;
  name?: string;
  legal_name?: string | null;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: ClinicAddress;
  notifications?: ClinicNotifications;
  timezone: string;
  uses_commission: boolean;
  business_hours: ClinicBusinessHour[];
  flagged_for_review?: FlaggedForReviewDay[];
}

export interface ClinicSettingsPayload {
  timezone: string;
  business_hours: ClinicBusinessHour[];
  uses_commission?: boolean;
  name?: string;
  legal_name?: string | null;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: ClinicAddress;
  notifications?: ClinicNotifications;
}

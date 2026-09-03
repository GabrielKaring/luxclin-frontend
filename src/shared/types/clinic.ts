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

export interface ClinicSettings {
  id: string;
  timezone: string;
  uses_commission: boolean;
  business_hours: ClinicBusinessHour[];
  flagged_for_review?: FlaggedForReviewDay[];
}

export interface ClinicSettingsPayload {
  timezone: string;
  business_hours: ClinicBusinessHour[];
  uses_commission?: boolean;
}

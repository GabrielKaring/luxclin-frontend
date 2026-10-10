export type PlanCode = "essencial" | "profissional" | "premium";

export type PlanModule = "financial" | "client_portal" | "predictive_analytics";

export type PlanInterval = "monthly" | "annual";

export type PlanSource = "trial" | "gateway" | "manual" | "legacy";

export type ClinicAccessStatus =
  | "trial"
  | "trial_expired"
  | "active"
  | "past_due"
  | "suspended"
  | "canceled"
  | "blocked";

export interface ScheduledChange {
  plan: PlanCode;
  interval: PlanInterval | null;
  effectiveAt: string | null;
}

export interface ClinicAccess {
  status: ClinicAccessStatus | null;
  trialEndsAt: string | null;
  deletionAt: string | null;
  currentPeriodEnd: string | null;
  graceEndsAt: string | null;
  blockedAt: string | null;
}

export interface ClinicPlan {
  code: PlanCode | null;
  interval: PlanInterval | null;
  source: PlanSource | null;
  modules: PlanModule[];
  founder: boolean;
  scheduledChange: ScheduledChange | null;
  recommended: PlanCode | null;
}

export interface ClinicBilling {
  canManage: boolean;
  contactName: string | null;
}

export interface PlanPrice {
  interval: PlanInterval;
  amountCents: number;
}

export interface BillingPlan {
  code: PlanCode;
  name: string;
  modules: PlanModule[];
  recommended: boolean;
  prices: PlanPrice[];
}

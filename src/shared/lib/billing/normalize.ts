import type {
  ClinicAccess,
  ClinicAccessStatus,
  ClinicBilling,
  ClinicPlan,
  PlanCode,
  PlanInterval,
  PlanModule,
  PlanSource,
  ScheduledChange,
} from "@/shared/types/billing";

const PLAN_CODES: readonly PlanCode[] = ["essencial", "profissional", "premium"];

const PLAN_MODULES: readonly PlanModule[] = ["financial", "client_portal", "predictive_analytics"];

const PLAN_INTERVALS: readonly PlanInterval[] = ["monthly", "annual"];

const PLAN_SOURCES: readonly PlanSource[] = ["trial", "gateway", "manual", "legacy"];

const ACCESS_STATUSES: readonly ClinicAccessStatus[] = [
  "trial",
  "trial_expired",
  "active",
  "past_due",
  "suspended",
  "canceled",
  "blocked",
];

function oneOf<T extends string>(allowed: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

export function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export function cents(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const NAVIGABLE_PROTOCOLS = new Set(["https:", "http:"]);

export function navigableUrl(value: unknown): string | null {
  const url = text(value);

  if (!url) return null;

  try {
    return NAVIGABLE_PROTOCOLS.has(new URL(url).protocol) ? url : null;
  } catch {
    return null;
  }
}

export function planCode(value: unknown): PlanCode | null {
  return oneOf(PLAN_CODES, value);
}

export function planInterval(value: unknown): PlanInterval | null {
  return oneOf(PLAN_INTERVALS, value);
}

export function accessStatus(value: unknown): ClinicAccessStatus | null {
  return oneOf(ACCESS_STATUSES, value);
}

export function planModules(value: unknown): PlanModule[] {
  if (!Array.isArray(value)) return [];

  return PLAN_MODULES.filter((module) => value.includes(module));
}

export function scheduledChange(value: unknown): ScheduledChange | null {
  const change = record(value);
  const plan = planCode(change?.plan);

  if (!change || !plan) return null;

  return {
    plan,
    interval: planInterval(change.interval),
    effectiveAt: text(change.effective_at),
  };
}

export function normalizeClinicAccess(value: unknown): ClinicAccess | null {
  const access = record(value);

  if (!access) return null;

  return {
    status: accessStatus(access.status),
    trialEndsAt: text(access.trial_ends_at),
    deletionAt: text(access.deletion_at),
    currentPeriodEnd: text(access.current_period_end),
    graceEndsAt: text(access.grace_ends_at),
    blockedAt: text(access.blocked_at),
  };
}

export function normalizeClinicPlan(value: unknown): ClinicPlan | null {
  const plan = record(value);

  if (!plan) return null;

  return {
    code: planCode(plan.code),
    interval: planInterval(plan.interval),
    source: oneOf(PLAN_SOURCES, plan.source),
    modules: planModules(plan.modules),
    founder: plan.founder === true,
    scheduledChange: scheduledChange(plan.scheduled_change),
    recommended: planCode(plan.recommended),
  };
}

export function normalizeClinicBilling(value: unknown): ClinicBilling | null {
  const billing = record(value);

  if (!billing) return null;

  return {
    canManage: billing.can_manage === true,
    contactName: text(billing.contact_name),
  };
}

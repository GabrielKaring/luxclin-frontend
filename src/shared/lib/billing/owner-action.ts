import type { ClinicAccessStatus } from "@/shared/types/billing";
import type { AccessDenialCode } from "./access-denial";

export interface OwnerAction {
  label: string;
  href: string;
  contactPurpose: string;
}

export type OwnerActionSituation = Exclude<ClinicAccessStatus, "active"> | "outside_plan";

const SUBSCRIBE: OwnerAction = {
  label: "Assinar",
  href: "/billing/plans",
  contactPurpose: "para assinar",
};

const SETTLE: OwnerAction = {
  label: "Regularizar",
  href: "/billing/plans",
  contactPurpose: "para regularizar a assinatura",
};

const REACTIVATE: OwnerAction = {
  label: "Reativar",
  href: "/billing/plans",
  contactPurpose: "para reativar a assinatura",
};

const CHANGE_PLAN: OwnerAction = {
  label: "Ver planos",
  href: "/billing/plans",
  contactPurpose: "para mudar o plano da clínica",
};

const OWNER_ACTIONS: Record<OwnerActionSituation, OwnerAction> = {
  trial: SUBSCRIBE,
  trial_expired: SUBSCRIBE,
  past_due: SETTLE,
  suspended: SETTLE,
  canceled: REACTIVATE,
  blocked: REACTIVATE,
  outside_plan: CHANGE_PLAN,
};

export function ownerAction(situation: OwnerActionSituation): OwnerAction {
  return OWNER_ACTIONS[situation];
}

function denialSituation(denial: AccessDenialCode, accessStatus: unknown): OwnerActionSituation {
  switch (denial) {
    case "TRIAL_EXPIRED":
      return "trial_expired";
    case "CLINIC_ACCESS_BLOCKED":
      return "blocked";
    case "PLAN_UPGRADE_REQUIRED":
      return "outside_plan";
    case "SUBSCRIPTION_INACTIVE":
      return accessStatus === "canceled" ? "canceled" : "suspended";
  }
}

export function denialOwnerAction(denial: AccessDenialCode, accessStatus?: unknown): OwnerAction {
  return ownerAction(denialSituation(denial, accessStatus));
}

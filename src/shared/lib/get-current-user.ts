import "server-only";
import { cache } from "react";
import { serverApi } from "@/shared/api/server";
import {
  normalizeClinicAccess,
  normalizeClinicBilling,
  normalizeClinicPlan,
} from "@/shared/lib/billing/normalize";
import type { ClinicAccess, ClinicBilling, ClinicPlan } from "@/shared/types/billing";
import { isOnboardingStep, type OnboardingStep } from "@/shared/types/onboarding";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
  usesCommission: boolean;
  onboardingCompleted: boolean;
  onboardingStep: OnboardingStep;
  clinicDocument: string | null;
  clinicTimezone: string | null;
  setupTourCompletedAt: string | null;
  access: ClinicAccess | null;
  plan: ClinicPlan | null;
  billing: ClinicBilling | null;
}

export type CurrentUserResult =
  | { status: "ok"; user: CurrentUser }
  | { status: "unidentified" }
  | { status: "forbidden" }
  | { status: "unavailable" };

function resolveStep(raw: unknown, completed: boolean): OnboardingStep {
  if (isOnboardingStep(raw)) return raw;

  return completed ? "completed" : "registered";
}

export const getCurrentUserResult = cache(async (): Promise<CurrentUserResult> => {
  try {
    const res = await serverApi("api/v1/me");
    if (res.status === 401) return { status: "unidentified" };
    if (res.status === 403) return { status: "forbidden" };
    if (!res.ok) return { status: "unavailable" };

    const { data } = (await res.json()) as {
      data?: {
        id?: string;
        name?: string;
        email?: string;
        roles?: string[];
        permissions?: string[];
        setup_tour_completed_at?: string | null;
        clinic?: {
          timezone?: string;
          uses_commission?: boolean;
          onboarding_completed?: boolean;
          onboarding_step?: string;
          document?: string | null;
          access?: unknown;
          plan?: unknown;
          billing?: unknown;
        };
      };
    };

    const completed = data?.clinic?.onboarding_completed !== false;
    const step = data?.clinic?.onboarding_step;

    return {
      status: "ok",
      user: {
        id: data?.id ?? "",
        name: data?.name ?? "",
        email: data?.email ?? "",
        roles: data?.roles ?? [],
        permissions: data?.permissions ?? [],
        usesCommission: data?.clinic?.uses_commission !== false,
        onboardingCompleted: completed,
        clinicDocument: data?.clinic?.document ?? null,
        clinicTimezone: data?.clinic?.timezone ?? null,
        onboardingStep: resolveStep(step, completed),
        setupTourCompletedAt: data?.setup_tour_completed_at ?? null,
        access: normalizeClinicAccess(data?.clinic?.access),
        plan: normalizeClinicPlan(data?.clinic?.plan),
        billing: normalizeClinicBilling(data?.clinic?.billing),
      },
    };
  } catch {
    return { status: "unavailable" };
  }
});


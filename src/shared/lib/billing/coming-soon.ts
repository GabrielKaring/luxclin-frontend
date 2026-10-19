import type { PlanCode, PlanModule } from "@/shared/types/billing";

export const COMING_SOON_PLAN: PlanCode = "premium";

export const COMING_SOON_MODULES: readonly PlanModule[] = [
  "financial",
  "client_portal",
  "predictive_analytics",
];

export function comingSoonPlanWith(module: PlanModule): PlanCode | undefined {
  return COMING_SOON_MODULES.includes(module) ? COMING_SOON_PLAN : undefined;
}

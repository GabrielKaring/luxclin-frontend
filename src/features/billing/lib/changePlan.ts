import { COMING_SOON_MODULES, COMING_SOON_PLAN } from "@/shared/lib/billing/coming-soon";
import { navigableUrl, record, cents } from "@/shared/lib/billing/normalize";
import type { BillingPlan, PlanCode, PlanInterval, PlanModule } from "@/shared/types/billing";
import { BillingActionError, GATEWAY_UNAVAILABLE_MESSAGE } from "./apiError";
import { priceFor } from "./plans";

export interface PlanTarget {
  plan: PlanCode;
  interval: PlanInterval;
}

export interface CurrentPlan {
  plan: PlanCode | null;
  interval: PlanInterval | null;
}

export type ChangePlanResult =
  | { kind: "checkout"; checkoutUrl: string; amountCents: number | null }
  | { kind: "scheduled" };

export const ANNUAL_TO_MONTHLY_MESSAGE =
  "Para passar do anual para o mensal, só cancelando no fim do período pago e assinando de novo.";

export const SMALLER_PLAN_INTERVAL_MESSAGE =
  "Para ir a um plano menor, troque o plano no ciclo atual e, depois, o ciclo.";

export const CHANGE_PLAN_MESSAGES = {
  conflict: "Essa troca não está disponível para a assinatura atual.",
  fallback: "Não foi possível trocar o plano. Tente de novo.",
  unavailable: GATEWAY_UNAVAILABLE_MESSAGE,
};

export function blocksIntervalChange(current: CurrentPlan, interval: PlanInterval): boolean {
  return current.interval === "annual" && interval === "monthly";
}

function isSmallerPlan(
  entry: BillingPlan,
  plans: readonly BillingPlan[],
  current: CurrentPlan,
): boolean {
  if (!current.interval) return false;

  const currentPlan = plans.find((plan) => plan.code === current.plan);
  const currentPrice = currentPlan ? priceFor(currentPlan, current.interval) : null;
  const targetPrice = priceFor(entry, current.interval);

  return currentPrice !== null && targetPrice !== null && targetPrice < currentPrice;
}

function blocksSmallerPlan(
  entry: BillingPlan,
  plans: readonly BillingPlan[],
  current: CurrentPlan,
  interval: PlanInterval,
): boolean {
  return interval !== current.interval && isSmallerPlan(entry, plans, current);
}

export function hidesSmallerPlans(
  plans: readonly BillingPlan[],
  current: CurrentPlan,
  interval: PlanInterval,
): boolean {
  return plans.some((entry) => blocksSmallerPlan(entry, plans, current, interval));
}

export function planOptions(
  plans: readonly BillingPlan[],
  current: CurrentPlan,
  interval: PlanInterval,
): BillingPlan[] {
  if (blocksIntervalChange(current, interval)) return [];

  return plans.filter(
    (entry) =>
      priceFor(entry, interval) !== null &&
      !(entry.code === current.plan && interval === current.interval) &&
      !blocksSmallerPlan(entry, plans, current, interval),
  );
}

export function modulesOf(
  code: PlanCode | null,
  plans: readonly BillingPlan[],
): readonly PlanModule[] {
  const listed = plans.find((entry) => entry.code === code);

  if (listed) return listed.modules;

  return code === COMING_SOON_PLAN ? COMING_SOON_MODULES : [];
}

export function lostModules(
  current: PlanCode | null,
  target: PlanCode,
  plans: readonly BillingPlan[],
): PlanModule[] {
  const kept = modulesOf(target, plans);

  return modulesOf(current, plans).filter((module) => !kept.includes(module));
}

export function changePlanResult(body: unknown): ChangePlanResult {
  const data = record(record(body)?.data);

  if (data && "checkout_url" in data) {
    const checkoutUrl = navigableUrl(data.checkout_url);

    if (!checkoutUrl) throw new BillingActionError(GATEWAY_UNAVAILABLE_MESSAGE);

    return { kind: "checkout", checkoutUrl, amountCents: cents(data.amount_cents) };
  }

  return { kind: "scheduled" };
}

import { planCode, planInterval, record } from "@/shared/lib/billing/normalize";
import type { PlanCode, PlanInterval } from "@/shared/types/billing";

const STORAGE_KEY = "luxclin:billing:expected-checkout";

export interface CheckoutExpectation {
  plan: PlanCode;
  interval: PlanInterval;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function rememberCheckoutExpectation(expectation: CheckoutExpectation): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(expectation));
  } catch {
    return;
  }
}

export function forgetCheckoutExpectation(): void {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

export function readCheckoutExpectation(): CheckoutExpectation | null {
  try {
    const stored = record(JSON.parse(storage()?.getItem(STORAGE_KEY) ?? "null"));
    const plan = planCode(stored?.plan);
    const interval = planInterval(stored?.interval);

    return plan && interval ? { plan, interval } : null;
  } catch {
    return null;
  }
}

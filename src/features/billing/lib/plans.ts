import { COMING_SOON_PLAN } from "@/shared/lib/billing/coming-soon";
import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cents, planCode, planInterval, planModules, record } from "@/shared/lib/billing/normalize";
import { PayloadError } from "@/shared/lib/http-error";
import type { BillingPlan, PlanInterval, PlanPrice } from "@/shared/types/billing";

export const BASE_FEATURES = "Agenda, pacientes, prontuário, equipe e LGPD";

export const ANNUAL_DISCOUNT_HINT = "2 meses de desconto";

export const INTERVAL_OPTIONS: readonly { value: PlanInterval; label: string }[] = [
  { value: "monthly", label: INTERVAL_LABELS.monthly },
  { value: "annual", label: INTERVAL_LABELS.annual },
];

export const INTERVAL_SUFFIX: Record<PlanInterval, string> = {
  monthly: "/mês",
  annual: "/ano",
};

function price(value: unknown): PlanPrice[] {
  const entry = record(value);
  const interval = planInterval(entry?.interval);
  const amountCents = cents(entry?.amount_cents);

  if (!interval || amountCents === null) return [];

  return [{ interval, amountCents }];
}

function plan(value: unknown): BillingPlan[] {
  const entry = record(value);
  const code = planCode(entry?.code);

  if (!entry || !code) return [];

  const name = typeof entry.name === "string" && entry.name.trim() ? entry.name : PLAN_LABELS[code];

  return [
    {
      code,
      name,
      modules: planModules(entry.modules),
      recommended: entry.recommended === true,
      prices: Array.isArray(entry.prices) ? entry.prices.flatMap(price) : [],
    },
  ];
}

export function normalizePlans(value: unknown): BillingPlan[] {
  if (!Array.isArray(value)) throw new PayloadError("Não foi possível ler a lista de planos.");

  return value.flatMap(plan);
}

export function priceFor(billingPlan: BillingPlan, interval: PlanInterval): number | null {
  return billingPlan.prices.find((entry) => entry.interval === interval)?.amountCents ?? null;
}

export function sellsComingSoonPlan(plans: readonly BillingPlan[]): boolean {
  return plans.some((entry) => entry.code === COMING_SOON_PLAN);
}

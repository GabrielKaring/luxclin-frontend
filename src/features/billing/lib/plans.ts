import { PLAN_LABELS } from "@/shared/lib/billing/labels";
import { planCode, planInterval, planModules } from "@/shared/lib/billing/normalize";
import { PayloadError } from "@/shared/lib/http-error";
import type {
  BillingPlan,
  PlanCode,
  PlanInterval,
  PlanModule,
  PlanPrice,
} from "@/shared/types/billing";

export const COMING_SOON_PLAN: PlanCode = "premium";

export const COMING_SOON_MODULES: readonly PlanModule[] = [
  "financial",
  "client_portal",
  "predictive_analytics",
];

export const BASE_FEATURES = "Agenda, pacientes, prontuário, equipe e LGPD";

export const ANNUAL_DISCOUNT_HINT = "2 meses de desconto";

export const INTERVAL_SUFFIX: Record<PlanInterval, string> = {
  monthly: "/mês",
  annual: "/ano",
};

type RawItem = Record<string, unknown>;

function isItem(value: unknown): value is RawItem {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function price(value: unknown): PlanPrice[] {
  if (!isItem(value)) return [];

  const interval = planInterval(value.interval);
  const amountCents = value.amount_cents;

  if (!interval || typeof amountCents !== "number" || !Number.isFinite(amountCents)) return [];

  return [{ interval, amountCents }];
}

function plan(value: unknown): BillingPlan[] {
  if (!isItem(value)) return [];

  const code = planCode(value.code);

  if (!code) return [];

  const name = typeof value.name === "string" && value.name.trim() ? value.name : PLAN_LABELS[code];

  return [
    {
      code,
      name,
      modules: planModules(value.modules),
      recommended: value.recommended === true,
      prices: Array.isArray(value.prices) ? value.prices.flatMap(price) : [],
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

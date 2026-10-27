import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cents, planCode, planInterval, planModules, record } from "@/shared/lib/billing/normalize";
import { PayloadError } from "@/shared/lib/http-error";
import type { BillingPlan, PlanCode, PlanInterval, PlanPrice } from "@/shared/types/billing";

export const BASE_FEATURES = "Agenda, pacientes, prontuário, equipe e LGPD";

export const PER_MONTH = "/mês";

export const INTERVAL_OPTIONS: readonly { value: PlanInterval; label: string }[] = [
  { value: "monthly", label: INTERVAL_LABELS.monthly },
  { value: "annual", label: INTERVAL_LABELS.annual },
];

const CENTS_PER_REAL = 100;

const MONTHS_PER_YEAR = 12;

export function formatPlanAmount(amountCents: number): string {
  const fractionDigits = amountCents % CENTS_PER_REAL === 0 ? 0 : 2;

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amountCents / CENTS_PER_REAL);
}

export function monthlyShareOf(annualCents: number): number {
  return Math.floor(annualCents / (MONTHS_PER_YEAR * CENTS_PER_REAL)) * CENTS_PER_REAL;
}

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

export function annualSavings(billingPlan: BillingPlan): number | null {
  const monthly = priceFor(billingPlan, "monthly");
  const annual = priceFor(billingPlan, "annual");

  if (monthly === null || annual === null) return null;

  const savings = MONTHS_PER_YEAR * monthly - annual;

  return savings > 0 ? savings : null;
}

export function professionalMarkup(plans: readonly BillingPlan[]): number | null {
  const monthlyOf = (code: PlanCode) => {
    const listed = plans.find((entry) => entry.code === code);

    return listed ? priceFor(listed, "monthly") : null;
  };
  const professional = monthlyOf("profissional");
  const essential = monthlyOf("essencial");

  if (professional === null || essential === null) return null;

  const markup = professional - essential;

  return markup > 0 ? markup : null;
}

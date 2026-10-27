import { Check } from "lucide-react";
import { MODULE_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cn } from "@/shared/lib/utils";
import type { BillingPlan, PlanInterval, PlanModule } from "@/shared/types/billing";
import { Button, CARD_FRAME, LuxBadge } from "@/shared/ui";
import {
  annualSavings,
  BASE_FEATURES,
  formatPlanAmount,
  monthlyShareOf,
  PER_MONTH,
  priceFor,
} from "../lib/plans";

interface PlanCardProps {
  plan: BillingPlan;
  interval: PlanInterval;
  markupCents: number | null;
  current: boolean;
  opening: boolean;
  disabled: boolean;
  onSubscribe: () => void;
}

interface PlanPriceProps {
  plan: BillingPlan;
  interval: PlanInterval;
  amountCents: number;
}

function PlanPrice({ plan, interval, amountCents }: Readonly<PlanPriceProps>) {
  if (interval === "monthly") {
    return (
      <p className="flex items-baseline gap-1">
        <span className="lux-num text-stat">{formatPlanAmount(amountCents)}</span>
        <span className="text-body-sm text-neutral-600">{PER_MONTH}</span>
      </p>
    );
  }

  const monthlyCents = priceFor(plan, "monthly");
  const savingsCents = annualSavings(plan);

  return (
    <div className="space-y-1">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {monthlyCents !== null && (
          <s className="lux-num text-body text-neutral-600">{formatPlanAmount(monthlyCents)}</s>
        )}
        <span className="flex items-baseline gap-1">
          <span className="lux-num text-stat">{formatPlanAmount(monthlyShareOf(amountCents))}</span>
          <span className="text-body-sm text-neutral-600">{PER_MONTH}</span>
        </span>
      </p>
      <p className="lux-num text-body-sm text-neutral-600">
        cobrado {formatPlanAmount(amountCents)} uma vez por ano
      </p>
      {savingsCents !== null && (
        <p className="lux-num text-body-sm font-medium text-success-fg">
          Economize {formatPlanAmount(savingsCents)} por ano
        </p>
      )}
    </div>
  );
}

function PlanFeatures({ modules }: Readonly<{ modules: readonly PlanModule[] }>) {
  return (
    <ul className="space-y-2 text-body-sm text-neutral-800">
      {[BASE_FEATURES, ...modules.map((module) => MODULE_LABELS[module])].map((feature) => (
        <li key={feature} className="flex items-start gap-2">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-600" />
          {feature}
        </li>
      ))}
    </ul>
  );
}

export function PlanCard({
  plan,
  interval,
  markupCents,
  current,
  opening,
  disabled,
  onSubscribe,
}: Readonly<PlanCardProps>) {
  const amountCents = priceFor(plan, interval);

  return (
    <article
      aria-label={`Plano ${plan.name}`}
      className={cn(
        CARD_FRAME,
        "flex flex-col gap-4 p-5",
        plan.recommended && "ring-1 ring-brand",
      )}
    >
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-h2">{plan.name}</h2>
          {plan.recommended && <LuxBadge variant="primary">Recomendado</LuxBadge>}
          {current && <LuxBadge variant="success">Plano atual</LuxBadge>}
        </div>
        {amountCents === null ? (
          <p className="text-body-sm text-neutral-600">Indisponível neste ciclo.</p>
        ) : (
          <PlanPrice plan={plan} interval={interval} amountCents={amountCents} />
        )}
        {markupCents !== null && (
          <p className="lux-num text-body-sm text-neutral-600">
            {formatPlanAmount(markupCents)} a mais que o {PLAN_LABELS.essencial}
          </p>
        )}
      </header>

      <PlanFeatures modules={plan.modules} />

      {amountCents !== null && (
        <Button type="button" className="mt-auto" disabled={disabled} onClick={onSubscribe}>
          {opening ? "Abrindo pagamento…" : "Assinar"}
        </Button>
      )}
    </article>
  );
}

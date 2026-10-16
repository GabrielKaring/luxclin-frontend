import { Check } from "lucide-react";
import { COMING_SOON_MODULES, COMING_SOON_PLAN } from "@/shared/lib/billing/coming-soon";
import { MODULE_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cn, formatCurrency } from "@/shared/lib/utils";
import type { BillingPlan, PlanInterval, PlanModule } from "@/shared/types/billing";
import { Button, CARD_FRAME, LuxBadge } from "@/shared/ui";
import { BASE_FEATURES, INTERVAL_SUFFIX, priceFor } from "../lib/plans";

interface PlanCardProps {
  plan: BillingPlan;
  interval: PlanInterval;
  current: boolean;
  opening: boolean;
  disabled: boolean;
  onSubscribe: () => void;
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
        plan.recommended && "border-primary-600 ring-1 ring-primary-600",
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
          <p className="flex items-baseline gap-1">
            <span className="lux-num text-stat">{formatCurrency(amountCents, true)}</span>
            <span className="text-body-sm text-neutral-600">{INTERVAL_SUFFIX[interval]}</span>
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

export function ComingSoonPlanCard({ current }: Readonly<{ current: boolean }>) {
  const name = PLAN_LABELS[COMING_SOON_PLAN];

  return (
    <article
      aria-label={`Plano ${name}`}
      className={cn(CARD_FRAME, "flex flex-col gap-4 bg-neutral-50 p-5")}
    >
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="text-h2">{name}</h2>
        <LuxBadge variant="neutral">Em breve</LuxBadge>
        {current && <LuxBadge variant="success">Plano atual</LuxBadge>}
      </header>

      <PlanFeatures modules={COMING_SOON_MODULES} />
    </article>
  );
}

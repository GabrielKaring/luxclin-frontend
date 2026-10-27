import type { BillingPlan, PlanCode, PlanInterval } from "@/shared/types/billing";
import { formatPlanAmount, monthlyShareOf, PER_MONTH, priceFor } from "../lib/plans";

interface PlanChoiceListProps {
  plans: readonly BillingPlan[];
  interval: PlanInterval;
  selected: PlanCode | null;
  onSelect: (plan: PlanCode) => void;
}

export function PlanChoiceList({
  plans,
  interval,
  selected,
  onSelect,
}: Readonly<PlanChoiceListProps>) {
  if (plans.length === 0) {
    return (
      <p className="text-body-sm text-neutral-600">Nenhum outro plano disponível neste ciclo.</p>
    );
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-h3 mb-2">Novo plano</legend>
      {plans.map((plan) => {
        const amountCents = priceFor(plan, interval);

        return (
          <label
            key={plan.code}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-neutral-200 p-3 has-[:checked]:border-primary-600"
          >
            <input
              type="radio"
              name="change-plan-target"
              value={plan.code}
              checked={selected === plan.code}
              onChange={() => onSelect(plan.code)}
              className="size-4 accent-primary-600"
            />
            <span className="text-body-sm flex-1 font-medium text-neutral-800">{plan.name}</span>
            {amountCents !== null && (
              <span className="lux-num text-body-sm text-right text-neutral-600">
                {interval === "annual"
                  ? `${formatPlanAmount(monthlyShareOf(amountCents))}${PER_MONTH}, cobrado ${formatPlanAmount(amountCents)} por ano`
                  : `${formatPlanAmount(amountCents)}${PER_MONTH}`}
              </span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

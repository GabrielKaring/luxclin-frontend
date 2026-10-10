"use client";

import type { ReactNode } from "react";
import { CalendarClock, CreditCard } from "lucide-react";
import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cn } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type {
  BillingSubscription,
  PendingCheckout,
  PlanCode,
  PlanInterval,
  ScheduledChange,
} from "@/shared/types/billing";
import { Button, CARD_FRAME } from "@/shared/ui";
import { billingDate, MISSING_VALUE } from "../lib/format";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";

function planWithInterval(plan: PlanCode | null, interval: PlanInterval | null): string {
  const name = plan ? PLAN_LABELS[plan] : MISSING_VALUE;

  return interval ? `${name} (${INTERVAL_LABELS[interval].toLowerCase()})` : name;
}

function Detail({ term, children }: Readonly<{ term: string; children: ReactNode }>) {
  return (
    <div>
      <dt className="text-h3">{term}</dt>
      <dd className="text-body-sm mt-1 text-neutral-800">{children}</dd>
    </div>
  );
}

function ScheduledChangeNotice({ change }: Readonly<{ change: ScheduledChange }>) {
  const timeZone = useClinicTimezone();
  const effectiveAt = billingDate(change.effectiveAt, timeZone);
  const target = planWithInterval(change.plan, change.interval);

  return (
    <div
      role="status"
      className="text-body-sm flex items-start gap-3 rounded-md border border-info-border bg-info-bg p-4 text-info-fg"
    >
      <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">Troca agendada:</span>{" "}
        {effectiveAt
          ? `a partir de ${effectiveAt}, o plano passa a ser ${target}.`
          : `o plano passa a ser ${target} na próxima renovação.`}
      </p>
    </div>
  );
}

function PendingCheckoutNotice({ checkout }: Readonly<{ checkout: PendingCheckout }>) {
  const target = checkout.plan
    ? ` do plano ${planWithInterval(checkout.plan, checkout.interval)}`
    : "";

  return (
    <div className="text-body-sm flex flex-wrap items-center gap-3 rounded-md border border-warning-border bg-warning-bg p-4 text-warning-fg">
      <CreditCard aria-hidden className="size-4 shrink-0" />
      <p className="flex-1">{`Há um pagamento${target} esperando para ser concluído.`}</p>
      <Button asChild size="sm">
        <a href={checkout.checkoutUrl}>Continuar pagamento</a>
      </Button>
    </div>
  );
}

interface SubscriptionDetailsProps {
  subscription: BillingSubscription;
}

export function SubscriptionDetails({ subscription }: Readonly<SubscriptionDetailsProps>) {
  const timeZone = useClinicTimezone();
  const periodEnd = billingDate(subscription.currentPeriodEnd, timeZone);

  return (
    <div className="space-y-4">
      <dl className={cn(CARD_FRAME, "grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4")}>
        <Detail term="Plano">
          {subscription.plan ? PLAN_LABELS[subscription.plan] : MISSING_VALUE}
        </Detail>
        {subscription.interval && (
          <Detail term="Ciclo">{INTERVAL_LABELS[subscription.interval]}</Detail>
        )}
        <Detail term="Situação">
          {subscription.status ? (
            <SubscriptionStatusBadge status={subscription.status} />
          ) : (
            MISSING_VALUE
          )}
        </Detail>
        {periodEnd && (
          <Detail term={subscription.cancelAtPeriodEnd ? "Acesso até" : "Próxima cobrança"}>
            {periodEnd}
          </Detail>
        )}
      </dl>

      {subscription.scheduledChange && (
        <ScheduledChangeNotice change={subscription.scheduledChange} />
      )}

      {subscription.pendingCheckout && (
        <PendingCheckoutNotice checkout={subscription.pendingCheckout} />
      )}
    </div>
  );
}

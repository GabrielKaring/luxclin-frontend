"use client";

import type { ReactNode } from "react";
import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cn } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { BillingSubscription, ClinicAccess } from "@/shared/types/billing";
import { CARD_FRAME } from "@/shared/ui";
import { MISSING_VALUE } from "../lib/format";
import { periodDetails, subscriptionSituation } from "../lib/period";
import { isSubscriptionActive } from "../lib/subscription";
import { PendingCheckoutNotice } from "./PendingCheckoutNotice";
import { ScheduledChangeNotice } from "./ScheduledChangeNotice";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";

function Detail({ term, children }: Readonly<{ term: string; children: ReactNode }>) {
  return (
    <div>
      <dt className="text-h3">{term}</dt>
      <dd className="text-body-sm mt-1 text-neutral-800">{children}</dd>
    </div>
  );
}

interface SubscriptionDetailsProps {
  subscription: BillingSubscription;
  access: ClinicAccess | null;
}

export function SubscriptionDetails({ subscription, access }: Readonly<SubscriptionDetailsProps>) {
  const timeZone = useClinicTimezone();
  const period = periodDetails(subscriptionSituation(subscription, access), timeZone);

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
        {period.map(({ term, value }) => (
          <Detail key={term} term={term}>
            {value}
          </Detail>
        ))}
      </dl>

      {subscription.scheduledChange && (
        <ScheduledChangeNotice
          change={subscription.scheduledChange}
          currentPlan={subscription.plan}
        />
      )}

      {subscription.pendingCheckout && (
        <PendingCheckoutNotice
          checkout={subscription.pendingCheckout}
          upgrade={isSubscriptionActive(subscription)}
        />
      )}
    </div>
  );
}

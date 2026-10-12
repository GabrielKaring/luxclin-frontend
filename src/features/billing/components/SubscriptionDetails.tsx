"use client";

import type { ReactNode } from "react";
import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { cn } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { BillingSubscription, ClinicAccess, PlanModule } from "@/shared/types/billing";
import { CARD_FRAME } from "@/shared/ui";
import { MISSING_VALUE } from "../lib/format";
import { periodDetails } from "../lib/period";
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
  lostModules: readonly PlanModule[];
}

export function SubscriptionDetails({
  subscription,
  access,
  lostModules,
}: Readonly<SubscriptionDetailsProps>) {
  const timeZone = useClinicTimezone();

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
        {periodDetails(subscription, access, timeZone).map(({ term, value }) => (
          <Detail key={term} term={term}>
            {value}
          </Detail>
        ))}
      </dl>

      {subscription.scheduledChange && (
        <ScheduledChangeNotice
          change={subscription.scheduledChange}
          lostModules={lostModules}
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

import {
  accessStatus,
  planCode,
  planInterval,
  record,
  scheduledChange,
  text,
} from "@/shared/lib/billing/normalize";
import { PayloadError } from "@/shared/lib/http-error";
import type {
  BillingSubscription,
  ClinicAccessStatus,
  PendingCheckout,
  SubscriptionPayment,
} from "@/shared/types/billing";

const ACTIVE_STATUS: ClinicAccessStatus = "active";

function amount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function payment(value: unknown): SubscriptionPayment[] {
  const entry = record(value);

  if (!entry) return [];

  return [
    {
      paidAt: text(entry.paid_at),
      amountCents: amount(entry.amount_cents),
      method: text(entry.method),
      receiptUrl: text(entry.receipt_url),
    },
  ];
}

function pendingCheckout(value: unknown): PendingCheckout | null {
  const checkout = record(value);
  const checkoutUrl = text(checkout?.checkout_url);

  if (!checkout || !checkoutUrl) return null;

  return {
    checkoutUrl,
    plan: planCode(checkout.plan),
    interval: planInterval(checkout.interval),
    createdAt: text(checkout.created_at),
  };
}

export function normalizeSubscription(value: unknown): BillingSubscription | null {
  if (value === null) return null;

  const subscription = record(value);

  if (!subscription) throw new PayloadError("Não foi possível ler a assinatura da clínica.");

  return {
    plan: planCode(subscription.plan),
    interval: planInterval(subscription.interval),
    status: accessStatus(subscription.status),
    currentPeriodEnd: text(subscription.current_period_end),
    cancelAtPeriodEnd: subscription.cancel_at_period_end === true,
    scheduledChange: scheduledChange(subscription.scheduled_change),
    payments: Array.isArray(subscription.payments) ? subscription.payments.flatMap(payment) : [],
    pendingCheckout: pendingCheckout(subscription.pending_checkout),
  };
}

export function subscriptionFromBody(body: unknown): BillingSubscription | null {
  return normalizeSubscription((body as { data?: unknown } | null)?.data);
}

export function isSubscriptionActive(
  subscription: BillingSubscription | null | undefined,
): boolean {
  return subscription?.status === ACTIVE_STATUS;
}

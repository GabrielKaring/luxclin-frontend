import {
  accessStatus,
  cents,
  navigableUrl,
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
  PaymentReversal,
  PendingCheckout,
  SubscriptionPayment,
} from "@/shared/types/billing";
import type { CheckoutExpectation } from "./checkoutExpectation";

const ACTIVE_STATUS: ClinicAccessStatus = "active";

const REACTIVATABLE_STATUSES = new Set<ClinicAccessStatus>(["canceled", "blocked"]);

const PAYMENT_PENDING_STATUSES = new Set<ClinicAccessStatus>(["past_due", "suspended"]);

const PAYMENT_REVERSALS: readonly PaymentReversal[] = ["refund", "chargeback"];

function paymentReversal(value: unknown): PaymentReversal | null {
  return PAYMENT_REVERSALS.find((reversal) => reversal === value) ?? null;
}

function payment(value: unknown): SubscriptionPayment[] {
  const entry = record(value);

  if (!entry) return [];

  return [
    {
      paidAt: text(entry.paid_at),
      amountCents: cents(entry.amount_cents),
      method: text(entry.method),
      receiptUrl: navigableUrl(entry.receipt_url),
      reversal: paymentReversal(entry.reversal),
    },
  ];
}

function pendingCheckout(value: unknown): PendingCheckout | null {
  const checkout = record(value);
  const checkoutUrl = navigableUrl(checkout?.checkout_url);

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

export function isCancellationScheduled(subscription: BillingSubscription): boolean {
  return isSubscriptionActive(subscription) && subscription.cancelAtPeriodEnd;
}

export function canReactivate(subscription: BillingSubscription): boolean {
  if (isCancellationScheduled(subscription)) return true;

  return subscription.status !== null && REACTIVATABLE_STATUSES.has(subscription.status);
}

export function isPaymentPending(subscription: BillingSubscription): boolean {
  return subscription.status !== null && PAYMENT_PENDING_STATUSES.has(subscription.status);
}

export function isCheckoutConfirmed(
  subscription: BillingSubscription | null | undefined,
  expectation: CheckoutExpectation | null,
): boolean {
  if (!subscription || !isSubscriptionActive(subscription)) return false;
  if (subscription.pendingCheckout !== null) return false;
  if (!expectation) return true;

  return (
    subscription.plan === expectation.plan && subscription.interval === expectation.interval
  );
}

export function isManageable(subscription: BillingSubscription): boolean {
  return isSubscriptionActive(subscription) && !subscription.cancelAtPeriodEnd;
}

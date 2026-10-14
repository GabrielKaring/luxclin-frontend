import { INTERVAL_LABELS, MODULE_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import type { PaymentReversal, PlanCode, PlanInterval, PlanModule } from "@/shared/types/billing";

const MODULE_LIST = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

const PAYMENT_METHOD_LABELS = new Map<string, string>([
  ["card", "Cartão"],
  ["pix", "PIX"],
]);

export const PAYMENT_REVERSAL_LABELS: Record<PaymentReversal, string> = {
  refund: "Reembolsado",
  chargeback: "Contestado",
};

export const MISSING_VALUE = "—";

export function billingDate(iso: string | null, timeZone?: string): string | null {
  if (!iso || Number.isNaN(Date.parse(iso))) return null;

  return formatDate(calendarDate(iso, timeZone));
}

export function moduleList(modules: readonly PlanModule[]): string {
  return MODULE_LIST.format(modules.map((module) => MODULE_LABELS[module]));
}

export function paymentMethodLabel(method: string | null): string {
  if (!method) return MISSING_VALUE;

  return PAYMENT_METHOD_LABELS.get(method) ?? method;
}

export function planWithInterval(plan: PlanCode | null, interval: PlanInterval | null): string {
  const name = plan ? PLAN_LABELS[plan] : MISSING_VALUE;

  return interval ? `${name} (${INTERVAL_LABELS[interval].toLowerCase()})` : name;
}

import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";

const PAYMENT_METHOD_LABELS = new Map<string, string>([
  ["card", "Cartão"],
  ["pix", "PIX"],
]);

export const MISSING_VALUE = "—";

export function billingDate(iso: string | null, timeZone?: string): string | null {
  if (!iso || Number.isNaN(Date.parse(iso))) return null;

  return formatDate(calendarDate(iso, timeZone));
}

export function paymentMethodLabel(method: string | null): string {
  if (!method) return MISSING_VALUE;

  return PAYMENT_METHOD_LABELS.get(method) ?? method;
}

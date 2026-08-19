import { formatCurrency } from "@/shared/lib/utils";

export function formatPrice(value: string): string {
  return formatCurrency(Number(value));
}

import { formatCurrency } from "@/shared/lib/utils";
import type { CommissionType } from "@/shared/types/financial";

const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export function formatAgreedCommission(type: CommissionType, value: number): string {
  return type === "percentage" ? `${percent.format(value)}%` : formatCurrency(value);
}

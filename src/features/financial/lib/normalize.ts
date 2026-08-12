import type {
  Commission,
  CommissionPage,
  CommissionStatus,
  CommissionTotals,
  CommissionType,
  FinancialSummary,
} from "@/shared/types/financial";
import { CommissionPayloadError } from "./errors";

export interface ApiCommission {
  id: string;
  appointment_date: string;
  procedure_name: string;
  professional_name: string;
  price: string;
  commission_type: CommissionType;
  commission_value: string;
  amount: string;
  status: CommissionStatus;
}

export interface ApiCommissionMeta {
  current_page: number;
  last_page: number;
  total: number;
  period: string;
  total_amount: number;
  commissions_count: number;
  period_status: CommissionStatus;
  paid_at: string | null;
}

function toAmount(field: string, value: string | number | null | undefined): number {
  const raw = typeof value === "string" ? value.trim() : value;
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);

  if (!Number.isFinite(parsed)) throw new CommissionPayloadError(field);

  return parsed;
}

export function normalizeCommission(commission: ApiCommission): Commission {
  return {
    id: commission.id,
    appointment_date: commission.appointment_date,
    procedure_name: commission.procedure_name,
    professional_name: commission.professional_name,
    price: toAmount("valor cobrado", commission.price),
    commission_type: commission.commission_type,
    commission_value: toAmount("comissão pactuada", commission.commission_value),
    amount: toAmount("valor creditado", commission.amount),
    status: commission.status,
  };
}

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

function requirePeriod(value: string): string {
  if (!PERIOD.test(value)) throw new CommissionPayloadError("período");

  return value;
}

export function normalizeTotals(meta: ApiCommissionMeta): CommissionTotals {
  return {
    period: requirePeriod(meta.period),
    total_amount: toAmount("total do período", meta.total_amount),
    commissions_count: toAmount("quantidade de comissões", meta.commissions_count),
    period_status: meta.period_status,
    paid_at: meta.paid_at,
  };
}

export interface ApiFinancialSummary {
  period: string;
  gross_revenue: string | number;
  total_commissions: string | number;
  net_profit: string | number;
  uses_commission: boolean;
}

export function normalizeSummary(summary: ApiFinancialSummary): FinancialSummary {
  return {
    period: requirePeriod(summary.period),
    gross_revenue: toAmount("faturamento bruto", summary.gross_revenue),
    total_commissions: toAmount("total de comissões", summary.total_commissions),
    net_profit: toAmount("resultado líquido", summary.net_profit),
    uses_commission: summary.uses_commission,
  };
}

export function normalizePage(meta: ApiCommissionMeta): CommissionPage {
  return {
    current_page: meta.current_page,
    last_page: meta.last_page,
    total: meta.total,
  };
}

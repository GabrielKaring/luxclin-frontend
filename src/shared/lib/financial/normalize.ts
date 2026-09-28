import type {
  Commission,
  CommissionPage,
  CommissionStatus,
  CommissionTotals,
  CommissionType,
  CommissionsClosed,
  DailyRevenue,
  FinancialSummary,
  ProcedureRevenue,
  ProfessionalRevenue,
} from "@/shared/types/financial";
import { FinancialPayloadError } from "./errors";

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
  per_page: number;
  total: number;
  period: string;
  total_amount: number;
  commissions_count: number;
  period_status: CommissionStatus;
  paid_at: string | null;
}

function toAmount(
  field: string,
  value: string | number | null | undefined,
  where?: string,
): number {
  const raw = typeof value === "string" ? value.trim() : value;
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);

  if (!Number.isFinite(parsed)) throw new FinancialPayloadError(field, where);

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
  if (!PERIOD.test(value)) throw new FinancialPayloadError("período");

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
  paid_commissions: string | number;
  open_commissions: string | number;
  net_profit: string | number;
}

export function normalizeSummary(summary: ApiFinancialSummary): FinancialSummary {
  return {
    period: requirePeriod(summary.period),
    gross_revenue: toAmount("faturamento bruto", summary.gross_revenue),
    total_commissions: toAmount("total de comissões", summary.total_commissions),
    paid_commissions: toAmount("comissões pagas", summary.paid_commissions),
    open_commissions: toAmount("comissões em aberto", summary.open_commissions),
    net_profit: toAmount("resultado líquido", summary.net_profit),
  };
}

export interface ApiDailyRevenue {
  date: string;
  revenue: string | number;
}

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const BY_DAY = "no faturamento por dia";

export function normalizeDailyRevenue(series: ApiDailyRevenue[]): DailyRevenue[] {
  return series.map((point) => {
    if (!DATE.test(point.date)) throw new FinancialPayloadError("data", BY_DAY);

    return { date: point.date, revenue: toAmount("faturamento do dia", point.revenue, BY_DAY) };
  });
}

export interface ApiProcedureRevenue {
  procedure_id: string;
  name: string;
  category?: string | null;
  is_deleted?: boolean;
  revenue: string | number;
}

const BY_PROCEDURE = "no faturamento por procedimento";

function categoryOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim();

  return trimmed ? trimmed : null;
}

export function normalizeProcedureRevenue(rows: ApiProcedureRevenue[]): ProcedureRevenue[] {
  return rows.map((row) => {
    if (!row.procedure_id?.trim()) {
      throw new FinancialPayloadError("identificador do procedimento", BY_PROCEDURE);
    }
    if (!row.name?.trim()) throw new FinancialPayloadError("nome do procedimento", BY_PROCEDURE);

    return {
      procedure_id: row.procedure_id,
      name: row.name,
      category: categoryOf(row.category),
      is_deleted: row.is_deleted === true,
      revenue: toAmount("faturamento do procedimento", row.revenue, BY_PROCEDURE),
    };
  });
}

export interface ApiProfessionalRevenue {
  professional_id: string;
  name: string;
  is_deleted?: boolean;
  sessions: string | number;
  gross_revenue: string | number;
  commissions: string | number | null;
}

const BY_PROFESSIONAL = "na repartição por profissional";

export function normalizeProfessionalRevenue(
  rows: ApiProfessionalRevenue[],
): ProfessionalRevenue[] {
  return rows.map((row) => {
    if (!row.professional_id?.trim()) {
      throw new FinancialPayloadError("identificador do profissional", BY_PROFESSIONAL);
    }
    if (!row.name?.trim()) throw new FinancialPayloadError("nome do profissional", BY_PROFESSIONAL);

    return {
      professional_id: row.professional_id,
      name: row.name,
      is_deleted: row.is_deleted === true,
      sessions: toAmount("atendimentos do profissional", row.sessions, BY_PROFESSIONAL),
      gross_revenue: toAmount("faturamento do profissional", row.gross_revenue, BY_PROFESSIONAL),
      commissions:
        row.commissions === null
          ? null
          : toAmount("repasse do profissional", row.commissions, BY_PROFESSIONAL),
    };
  });
}

export interface ApiCommissionsClosed {
  total_commissions: string | number;
  total_amount: string | number;
  professionals_count: string | number;
}

function toNumber(value: string | number | null | undefined): number | undefined {
  const raw = typeof value === "string" ? value.trim() : value;
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);

  return Number.isFinite(parsed) ? parsed : undefined;
}

export function normalizeClosed(closed: ApiCommissionsClosed): CommissionsClosed | undefined {
  const total_commissions = toNumber(closed.total_commissions);
  const total_amount = toNumber(closed.total_amount);
  const professionals_count = toNumber(closed.professionals_count);

  if (
    total_commissions === undefined ||
    total_amount === undefined ||
    professionals_count === undefined
  ) {
    return undefined;
  }

  return { total_commissions, total_amount, professionals_count };
}

export function normalizePage(meta: ApiCommissionMeta): CommissionPage {
  return {
    current_page: meta.current_page,
    last_page: meta.last_page,
    per_page: meta.per_page,
    total: meta.total,
  };
}

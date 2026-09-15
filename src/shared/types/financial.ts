export type CommissionType = "percentage" | "fixed";

/** Aberta até o gestor fechar o período; a partir daí o valor é imutável. */
export type CommissionStatus = "open" | "paid";

export interface Commission {
  id: string;
  appointment_date: string;
  procedure_name: string;
  professional_name: string;
  price: number;
  commission_type: CommissionType;
  commission_value: number;
  amount: number;
  status: CommissionStatus;
}

export interface CommissionTotals {
  period: string;
  total_amount: number;
  commissions_count: number;
  period_status: CommissionStatus;
  paid_at: string | null;
}

export interface CommissionPage {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

/** O modo de remuneração não vem daqui: quem decide é o `/me`, lido no servidor. */
export interface FinancialSummary {
  period: string;
  gross_revenue: number;
  total_commissions: number;
  paid_commissions: number;
  open_commissions: number;
  net_profit: number;
}

export interface DailyRevenue {
  date: string;
  revenue: number;
}

export interface ProcedureRevenue {
  procedure_id: string;
  name: string;
  is_deleted: boolean;
  revenue: number;
}

export interface CommissionsClosed {
  total_commissions: number;
  total_amount: number;
  professionals_count: number;
}

export interface CommissionExtract {
  commissions: Commission[];
  totals: CommissionTotals;
  page: CommissionPage;
}

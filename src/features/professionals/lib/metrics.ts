import { type Delta, deltaOf } from "@/shared/lib/delta";
import { formatCurrency } from "@/shared/lib/utils";
import type { ProfessionalRevenue } from "@/shared/types/financial";

export const NO_VALUE = "—";

export interface TeamTotals {
  sessions: number;
  revenue: number;
  commissions: number;
  ticket: number | null;
}

export function teamTotals(rows: readonly ProfessionalRevenue[]): TeamTotals {
  const sessions = rows.reduce((sum, row) => sum + row.sessions, 0);
  const revenue = rows.reduce((sum, row) => sum + row.gross_revenue, 0);
  const commissions = rows.reduce((sum, row) => sum + (row.commissions ?? 0), 0);

  return { sessions, revenue, commissions, ticket: sessions > 0 ? revenue / sessions : null };
}

export function monthDelta(current: number | null, previous: number | null): Delta | undefined {
  if (current === null || previous === null || previous === 0) return undefined;

  const percent = Math.round(((current - previous) / previous) * 100);

  return deltaOf(percent, `${Math.abs(percent)}%`);
}

export function formatMoney(value: number | null): string {
  return value === null ? NO_VALUE : formatCurrency(value);
}

export interface CardMetrics {
  sessions: string;
  revenue: string;
  commissions: string;
}

const EMPTY_CARD_METRICS: CardMetrics = {
  sessions: NO_VALUE,
  revenue: NO_VALUE,
  commissions: NO_VALUE,
};

export function cardMetrics(row: ProfessionalRevenue | undefined): CardMetrics {
  if (!row || row.sessions === 0) return EMPTY_CARD_METRICS;

  return {
    sessions: String(row.sessions),
    revenue: formatCurrency(row.gross_revenue),
    commissions: formatMoney(row.commissions),
  };
}

export function revenueById(
  rows: readonly ProfessionalRevenue[] | undefined,
): Map<string, ProfessionalRevenue> {
  return new Map((rows ?? []).map((row) => [row.professional_id, row]));
}

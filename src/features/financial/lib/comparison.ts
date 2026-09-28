import { type Delta, deltaOf } from "@/shared/lib/delta";
import type { FinancialSummary } from "@/shared/types/financial";

const EMPTY = "—";

const oneDecimal = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function roundHalfAway(value: number, digits: number): number {
  const factor = 10 ** digits;

  return (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor;
}

export function commissionRate(summary: FinancialSummary): number | null {
  if (summary.gross_revenue === 0) return null;

  return roundHalfAway((summary.total_commissions / summary.gross_revenue) * 100, 1);
}

export function formatCommissionRate(rate: number | null): string {
  return rate === null ? EMPTY : `${oneDecimal.format(rate)}%`;
}

export function grossRevenueDelta(
  current: FinancialSummary,
  previous: FinancialSummary,
): Delta | undefined {
  if (previous.gross_revenue === 0) return undefined;

  const change = (current.gross_revenue - previous.gross_revenue) / previous.gross_revenue;
  const percent = roundHalfAway(change * 100, 0);

  return deltaOf(percent, `${Math.abs(percent)}%`);
}

export function commissionRateDelta(
  current: FinancialSummary,
  previous: FinancialSummary,
): Delta | undefined {
  const now = commissionRate(current);
  const before = commissionRate(previous);

  if (now === null || before === null) return undefined;

  const points = roundHalfAway(now - before, 1);

  return deltaOf(points, `${oneDecimal.format(Math.abs(points))} pt`);
}

import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency, formatDateTime } from "@/shared/lib/utils";
import type { CommissionTotals } from "@/shared/types/financial";
import { LuxBadge, LuxStatCard } from "@/shared/ui";

const EMPTY = "—";

interface CommissionsSummaryProps {
  totals?: CommissionTotals;
  clinicTotals?: CommissionTotals;
  filtered?: boolean;
}

function periodStatus(totals: CommissionTotals) {
  if (totals.period_status === "paid") {
    return (
      <LuxBadge variant="success" dot className="text-body-sm px-3 py-1">
        {totals.paid_at ? `Pago em ${formatDateTime(totals.paid_at)}` : "Pago"}
      </LuxBadge>
    );
  }

  return (
    <LuxBadge variant="warning" dot className="text-body-sm px-3 py-1">
      Em aberto
    </LuxBadge>
  );
}

export function CommissionsSummary({
  totals,
  clinicTotals,
  filtered = false,
}: Readonly<CommissionsSummaryProps>) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <LuxStatCard
        label="Total de comissões"
        value={totals ? formatCurrency(totals.total_amount) : EMPTY}
        sub={totals ? formatPeriod(totals.period) : undefined}
      />
      <LuxStatCard
        label="Atendimentos com comissão"
        value={totals ? String(totals.commissions_count) : EMPTY}
      />
      <LuxStatCard
        label="Estado do período"
        value={clinicTotals ? periodStatus(clinicTotals) : EMPTY}
        sub={filtered ? "Clínica inteira" : undefined}
      />
    </div>
  );
}

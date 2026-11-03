import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency, formatDateTime } from "@/shared/lib/utils";
import type { CommissionTotals } from "@/shared/types/financial";
import { LuxBadge, LuxBlockSkeleton, LuxStatCard } from "@/shared/ui";

const UNAVAILABLE = "Indisponível";

interface TotalsState {
  totals?: CommissionTotals;
  failed: boolean;
}

interface CommissionsSummaryProps {
  own: TotalsState;
  clinic: TotalsState;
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

function display(
  { totals, failed }: TotalsState,
  render: (totals: CommissionTotals) => React.ReactNode,
): React.ReactNode {
  if (totals) return render(totals);
  if (failed) return UNAVAILABLE;

  return <LuxBlockSkeleton label="Carregando" className="h-7 w-24" />;
}

export function CommissionsSummary({
  own,
  clinic,
  filtered = false,
}: Readonly<CommissionsSummaryProps>) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <LuxStatCard
        label="Total de comissões"
        value={display(own, (totals) => formatCurrency(totals.total_amount))}
        sub={own.totals ? formatPeriod(own.totals.period) : undefined}
      />
      <LuxStatCard
        label="Atendimentos com comissão"
        value={display(own, (totals) => String(totals.commissions_count))}
      />
      <LuxStatCard
        label="Estado do período"
        value={display(clinic, periodStatus)}
        sub={filtered ? "Clínica inteira" : undefined}
      />
    </div>
  );
}

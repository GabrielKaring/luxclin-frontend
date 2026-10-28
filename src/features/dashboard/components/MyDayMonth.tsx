"use client";

import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { ProfessionalMonth } from "@/shared/types/dashboard";
import { LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";

function monthSub({ period, commission_amount }: ProfessionalMonth): string {
  const month = formatPeriod(period);

  if (commission_amount === null) return month;

  return `${month} · Comissão do mês até agora: ${formatCurrency(commission_amount)}`;
}

export function MyDayMonth() {
  const { data, isPending } = useProfessionalDashboard();

  if (isPending) return <LuxStatCardSkeleton />;
  if (!data) return null;

  return (
    <LuxStatCard
      label="Procedimentos no mês"
      value={data.month.procedures_completed}
      sub={monthSub(data.month)}
    />
  );
}

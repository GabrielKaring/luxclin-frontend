"use client";

import { formatPeriod } from "@/shared/lib/period";
import { LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";

export function MyDayMonth() {
  const { data, isPending } = useProfessionalDashboard();

  if (isPending) return <LuxStatCardSkeleton />;
  if (!data) return null;

  return (
    <LuxStatCard
      label="Procedimentos no mês"
      value={data.month.procedures_completed}
      sub={formatPeriod(data.month.period)}
    />
  );
}

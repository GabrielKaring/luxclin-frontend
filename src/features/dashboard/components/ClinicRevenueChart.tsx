"use client";

import dynamic from "next/dynamic";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { isForbidden } from "@/shared/lib/financial/errors";
import { DailyRevenueChartSkeleton } from "@/shared/ui/charts/DailyRevenueChartSkeleton";
import { DASHBOARD_STALE_TIME } from "../lib/cache";

const DailyRevenueChart = dynamic(
  () => import("@/shared/ui/charts/DailyRevenueChart").then((mod) => mod.DailyRevenueChart),
  { ssr: false, loading: () => <DailyRevenueChartSkeleton /> },
);

interface ClinicRevenueChartProps {
  period: string;
  showsFinancial: boolean;
}

export function ClinicRevenueChart({ period, showsFinancial }: Readonly<ClinicRevenueChartProps>) {
  const { isPending, error } = useRevenueDaily(period, "", DASHBOARD_STALE_TIME);

  if (isForbidden(error)) return null;
  if (isPending && !showsFinancial) return null;

  return (
    <div className="mt-6">
      {isPending ? (
        <DailyRevenueChartSkeleton />
      ) : (
        <DailyRevenueChart period={period} professionalId="" staleTime={DASHBOARD_STALE_TIME} />
      )}
    </div>
  );
}

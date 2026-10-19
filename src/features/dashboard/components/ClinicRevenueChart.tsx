"use client";

import dynamic from "next/dynamic";
import { useRevenueDaily } from "@/shared/hooks/useRevenueDaily";
import { isAccessDenied } from "@/shared/lib/http-error";
import { DailyRevenueChartSkeleton } from "@/shared/ui/charts/DailyRevenueChartSkeleton";
import { DASHBOARD_STALE_TIME } from "../lib/cache";

const DailyRevenueChart = dynamic(
  () => import("@/shared/ui/charts/DailyRevenueChart").then((mod) => mod.DailyRevenueChart),
  { ssr: false, loading: () => <DailyRevenueChartSkeleton /> },
);

interface ClinicRevenueChartProps {
  period: string;
}

export function ClinicRevenueChart({ period }: Readonly<ClinicRevenueChartProps>) {
  const { isPending, error } = useRevenueDaily(period, "", DASHBOARD_STALE_TIME);

  if (isAccessDenied(error)) return null;

  if (isPending) return <DailyRevenueChartSkeleton />;

  return <DailyRevenueChart period={period} professionalId="" staleTime={DASHBOARD_STALE_TIME} />;
}

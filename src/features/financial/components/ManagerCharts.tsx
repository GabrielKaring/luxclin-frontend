"use client";

import dynamic from "next/dynamic";

const DailyRevenueChart = dynamic(
  () => import("@/shared/ui/charts/DailyRevenueChart").then((mod) => mod.DailyRevenueChart),
  { ssr: false },
);

const ProcedureRevenueChart = dynamic(
  () => import("./ProcedureRevenueChart").then((mod) => mod.ProcedureRevenueChart),
  { ssr: false },
);

interface ManagerChartsProps {
  period: string;
  professionalId: string;
}

export function ManagerCharts({ period, professionalId }: Readonly<ManagerChartsProps>) {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <DailyRevenueChart period={period} professionalId={professionalId} />
      <ProcedureRevenueChart period={period} professionalId={professionalId} />
    </div>
  );
}

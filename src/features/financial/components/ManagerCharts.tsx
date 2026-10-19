"use client";

import dynamic from "next/dynamic";
import { useRevenueByProcedure } from "../hooks/useRevenueByProcedure";

const DailyRevenueChart = dynamic(
  () => import("@/shared/ui/charts/DailyRevenueChart").then((mod) => mod.DailyRevenueChart),
  { ssr: false },
);

const ProcedureRevenueChart = dynamic(
  () => import("./ProcedureRevenueChart").then((mod) => mod.ProcedureRevenueChart),
  { ssr: false },
);

const RevenueCompositionChart = dynamic(
  () => import("./RevenueCompositionChart").then((mod) => mod.RevenueCompositionChart),
  { ssr: false },
);

const ProfessionalRevenueChart = dynamic(
  () => import("./ProfessionalRevenueChart").then((mod) => mod.ProfessionalRevenueChart),
  { ssr: false },
);

interface ManagerChartsProps {
  period: string;
  professionalId: string;
}

export function ManagerCharts({ period, professionalId }: Readonly<ManagerChartsProps>) {
  const revenue = useRevenueByProcedure(period, professionalId);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <DailyRevenueChart period={period} professionalId={professionalId} />
      <ProcedureRevenueChart period={period} professionalId={professionalId} revenue={revenue} />
      <RevenueCompositionChart period={period} professionalId={professionalId} revenue={revenue} />
      <ProfessionalRevenueChart period={period} professionalId={professionalId} />
    </div>
  );
}

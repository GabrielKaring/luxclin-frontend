"use client";

import { percentDelta } from "../lib/indicators";
import { operationalKpis } from "../lib/kpis";
import { type FinancialKpi, useFinancialKpis } from "../hooks/useFinancialKpis";
import type { ClinicDashboard } from "@/shared/types/dashboard";
import { LuxRetryButton, LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { ClinicKpiMore, ClinicKpiTop } from "./ClinicKpiLayout";

interface ClinicKpisProps {
  data: ClinicDashboard;
  usesCommission: boolean;
}

function Kpi({ kpi, hero = false }: Readonly<{ kpi: FinancialKpi; hero?: boolean }>) {
  const { retry, ...content } = kpi;
  const action = retry && (
    <LuxRetryButton size="sm" isFetching={retry.isFetching} onRetry={retry.onRetry} />
  );

  return <LuxStatCard {...content} action={action} hero={hero} />;
}

function OperationalTop({ data }: Readonly<{ data: ClinicDashboard }>) {
  const { appointments, occupancy, pending, procedures } = operationalKpis(data);

  return (
    <ClinicKpiTop hero={<Kpi kpi={appointments} hero />}>
      <Kpi kpi={occupancy} />
      <Kpi kpi={pending} />
      <Kpi kpi={procedures} />
    </ClinicKpiTop>
  );
}

function useClinicFinancialKpis({ data, usesCommission }: ClinicKpisProps) {
  return useFinancialKpis({
    date: data.today.date,
    period: data.month.period,
    dayDelta: percentDelta(data.today.revenue?.delta_percent),
    usesCommission,
  });
}

function FinancialTop(props: Readonly<ClinicKpisProps>) {
  const financial = useClinicFinancialKpis(props);
  const { appointments, occupancy, pending } = operationalKpis(props.data);

  if (financial.status === "denied") return <OperationalTop data={props.data} />;

  const hero =
    financial.status === "ready" ? <Kpi kpi={financial.day} hero /> : <LuxStatCardSkeleton hero />;

  return (
    <ClinicKpiTop hero={hero}>
      <Kpi kpi={appointments} />
      <Kpi kpi={occupancy} />
      <Kpi kpi={pending} />
    </ClinicKpiTop>
  );
}

function FinancialMore(props: Readonly<ClinicKpisProps>) {
  const financial = useClinicFinancialKpis(props);
  const { procedures } = operationalKpis(props.data);

  if (financial.status === "denied") return null;

  if (financial.status === "pending") {
    return (
      <ClinicKpiMore>
        <Kpi kpi={procedures} />
        <LuxStatCardSkeleton />
        {props.usesCommission && <LuxStatCardSkeleton />}
      </ClinicKpiMore>
    );
  }

  return (
    <ClinicKpiMore>
      <Kpi kpi={procedures} />
      <Kpi kpi={financial.monthly} />
      {financial.commissions && <Kpi kpi={financial.commissions} />}
    </ClinicKpiMore>
  );
}

interface ClinicKpiSectionProps extends ClinicKpisProps {
  showsFinancial: boolean;
}

export function ClinicKpis({ showsFinancial, ...props }: Readonly<ClinicKpiSectionProps>) {
  return showsFinancial ? <FinancialTop {...props} /> : <OperationalTop data={props.data} />;
}

export function ClinicMoreKpis({ showsFinancial, ...props }: Readonly<ClinicKpiSectionProps>) {
  return showsFinancial ? <FinancialMore {...props} /> : null;
}

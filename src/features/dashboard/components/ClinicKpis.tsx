"use client";

import { percentDelta } from "../lib/indicators";
import { conflictsKpi, noShowKpi, operationalKpis } from "../lib/kpis";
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

function NoShowKpi({ data }: Readonly<{ data: ClinicDashboard }>) {
  const noShow = noShowKpi(data.month);

  return noShow && <Kpi kpi={noShow} />;
}

function ConflictsKpi({ data }: Readonly<{ data: ClinicDashboard }>) {
  const conflicts = conflictsKpi(data.month);

  return conflicts && <Kpi kpi={conflicts} />;
}

function OperationalMore({ data }: Readonly<{ data: ClinicDashboard }>) {
  if (!noShowKpi(data.month) && !conflictsKpi(data.month)) return null;

  return (
    <ClinicKpiMore>
      <NoShowKpi data={data} />
      <ConflictsKpi data={data} />
    </ClinicKpiMore>
  );
}

function FinancialMore(props: Readonly<ClinicKpisProps>) {
  const financial = useClinicFinancialKpis(props);
  const { procedures } = operationalKpis(props.data);

  if (financial.status === "denied") return <OperationalMore data={props.data} />;

  if (financial.status === "pending") {
    return (
      <ClinicKpiMore>
        <Kpi kpi={procedures} />
        <LuxStatCardSkeleton />
        {props.usesCommission && <LuxStatCardSkeleton />}
        <NoShowKpi data={props.data} />
        <ConflictsKpi data={props.data} />
      </ClinicKpiMore>
    );
  }

  return (
    <ClinicKpiMore>
      <Kpi kpi={procedures} />
      <Kpi kpi={financial.monthly} />
      {financial.commissions && <Kpi kpi={financial.commissions} />}
      <NoShowKpi data={props.data} />
      <ConflictsKpi data={props.data} />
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
  return showsFinancial ? <FinancialMore {...props} /> : <OperationalMore data={props.data} />;
}

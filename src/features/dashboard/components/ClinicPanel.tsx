"use client";

import { isUserRetryable } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import { Button, LuxAccessDenied, LuxLoadFailed, LuxStatCard } from "@/shared/ui";
import { useClinicDashboard } from "../hooks/useClinicDashboard";
import { failureMessage, isForbidden } from "../lib/errors";
import { ClinicFinancialCards } from "./ClinicFinancialCards";
import { ClinicInactiveResources } from "./ClinicInactiveResources";
import { ClinicPanelSkeleton } from "./ClinicPanelSkeleton";
import { ClinicRevenueChart } from "./ClinicRevenueChart";
import { ClinicUpcoming } from "./ClinicUpcoming";

interface ClinicPanelProps {
  usesCommission: boolean;
  showsFinancial: boolean;
  timeZone?: string;
}

export function ClinicPanel({
  usesCommission,
  showsFinancial,
  timeZone,
}: Readonly<ClinicPanelProps>) {
  const { data, isPending, isFetching, isError, error, refetch } = useClinicDashboard();

  if (isPending) {
    return <ClinicPanelSkeleton usesCommission={usesCommission} showsFinancial={showsFinancial} />;
  }

  if (isError || !data) {
    if (isForbidden(error)) return <LuxAccessDenied />;

    return (
      <LuxLoadFailed
        title="Não foi possível carregar os indicadores da clínica"
        message={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
              {isFetching ? "Carregando..." : "Tentar de novo"}
            </Button>
          ) : undefined
        }
      />
    );
  }

  const { today, month } = data;

  return (
    <div className="space-y-6">
      <ClinicInactiveResources resources={data.inactive_resources} />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <LuxStatCard label="Agendamentos hoje" value={today.total} sub={formatDate(today.date)} />
        <LuxStatCard label="Confirmados" value={today.by_status.confirmed} />
        <LuxStatCard label="Cancelados" value={today.by_status.cancelled} />
        <LuxStatCard
          label="Procedimentos realizados"
          value={month.procedures_completed}
          sub={formatPeriod(month.period)}
        />
        <ClinicFinancialCards
          date={today.date}
          period={month.period}
          usesCommission={usesCommission}
          showsFinancial={showsFinancial}
        />
      </div>
      <ClinicRevenueChart period={month.period} showsFinancial={showsFinancial} />
      <ClinicUpcoming date={today.date} timeZone={timeZone} />
    </div>
  );
}

"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { isUserRetryable } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import {
  Button,
  LuxAccessDenied,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
  LuxStatCard,
} from "@/shared/ui";
import { useClinicDashboard } from "../hooks/useClinicDashboard";
import { failureMessage, isForbidden } from "../lib/errors";
import { appointmentsLabel } from "../lib/header";
import { occupancySub, occupancyValue, pendingDelta, totalDelta } from "../lib/indicators";
import { ClinicFinancialCards } from "./ClinicFinancialCards";
import { ClinicInactiveResources } from "./ClinicInactiveResources";
import { ClinicPanelSkeleton } from "./ClinicPanelSkeleton";
import { ClinicRevenueChart } from "./ClinicRevenueChart";
import { ClinicReviewBanner } from "./ClinicReviewBanner";
import { ClinicUpcoming } from "./ClinicUpcoming";

interface ClinicPanelProps {
  greeting: string;
  today: string;
  usesCommission: boolean;
  showsFinancial: boolean;
  timeZone?: string;
}

function NewAppointmentAction() {
  return (
    <Button asChild>
      <Link href="/appointments">
        <CalendarPlus />
        Novo agendamento
      </Link>
    </Button>
  );
}

export function ClinicPanel({
  greeting,
  today,
  usesCommission,
  showsFinancial,
  timeZone,
}: Readonly<ClinicPanelProps>) {
  const { data, isPending, isFetching, isError, error, refetch } = useClinicDashboard();

  const header = (subtitle: string) => (
    <LuxPageHeader title={greeting} subtitle={subtitle} actions={<NewAppointmentAction />} />
  );

  if (isPending) {
    return (
      <div>
        {header(today)}
        <ClinicPanelSkeleton usesCommission={usesCommission} showsFinancial={showsFinancial} />
      </div>
    );
  }

  if (isError || !data) {
    if (isForbidden(error)) {
      return (
        <div>
          {header(today)}
          <LuxAccessDenied />
        </div>
      );
    }

    return (
      <div>
        {header(today)}
        <LuxLoadFailed
          title="Não foi possível carregar os indicadores da clínica"
          message={failureMessage(error)}
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
            ) : undefined
          }
        />
      </div>
    );
  }

  const { today: day, month } = data;
  const agendamentos = totalDelta(day.comparison);
  const pendentes = pendingDelta(day.by_status.scheduled, day.comparison);

  return (
    <div>
      {header(`${today} · ${appointmentsLabel(day.total)}`)}

      <div className="space-y-6">
        <ClinicReviewBanner />
        <ClinicInactiveResources resources={data.inactive_resources} />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <LuxStatCard
            label="Agendamentos hoje"
            value={day.total}
            sub={formatDate(day.date)}
            delta={agendamentos?.label}
            deltaDir={agendamentos?.dir}
          />
          <LuxStatCard
            label="Taxa de ocupação"
            value={occupancyValue(day.occupancy)}
            sub={occupancySub(day.occupancy)}
          />
          <LuxStatCard
            label="Confirmações pendentes"
            value={day.by_status.scheduled}
            delta={pendentes?.label}
            deltaDir={pendentes?.dir}
            lowerIsBetter
          />
          <LuxStatCard
            label="Procedimentos realizados"
            value={month.procedures_completed}
            sub={formatPeriod(month.period)}
          />
          <ClinicFinancialCards
            date={day.date}
            period={month.period}
            usesCommission={usesCommission}
            showsFinancial={showsFinancial}
          />
        </div>

        <div
          className={
            showsFinancial ? "grid items-stretch gap-4 xl:grid-cols-[1.4fr_1fr]" : "space-y-6"
          }
        >
          <ClinicUpcoming date={day.date} timeZone={timeZone} />
          <ClinicRevenueChart period={month.period} showsFinancial={showsFinancial} />
        </div>
      </div>
    </div>
  );
}

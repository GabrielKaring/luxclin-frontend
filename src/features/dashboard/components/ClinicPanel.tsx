"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import {
  accessRestriction,
  failureMessage,
  isForbidden,
  isUserRetryable,
} from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatDate } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  AccessRestrictionNotice,
  Button,
  LuxAccessDenied,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRefreshFailed,
  LuxRetryButton,
  LuxStatCard,
} from "@/shared/ui";
import { useClinicDashboard } from "../hooks/useClinicDashboard";
import { appointmentsLabel } from "../lib/header";
import {
  occupancySub,
  occupancyValue,
  pendingDelta,
  percentDelta,
  pointsDelta,
  totalDelta,
} from "../lib/indicators";
import { ClinicActivity } from "./ClinicActivity";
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
  timeZone?: string;
}

function NewAppointmentAction() {
  if (!useCan("appointments.create")) return null;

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
  timeZone,
}: Readonly<ClinicPanelProps>) {
  const showsFinancial = useCan("financial.view-reports");
  const showsAgenda = useCan("appointments.view-all");
  const { data, isPending, isFetching, isError, error, refetch } = useClinicDashboard();

  const header = (subtitle: string) => (
    <LuxPageHeader title={greeting} subtitle={subtitle} actions={<NewAppointmentAction />} />
  );

  if (isPending) {
    return (
      <div>
        {header(today)}
        <ClinicPanelSkeleton usesCommission={usesCommission} />
      </div>
    );
  }

  const retry = isUserRetryable(error) ? (
    <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
  ) : undefined;

  const restriction = accessRestriction(error);

  if (restriction) {
    return (
      <div>
        {header(today)}
        <AccessRestrictionNotice restriction={restriction} />
      </div>
    );
  }

  if (!data || isForbidden(error)) {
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
          action={retry}
        />
      </div>
    );
  }

  const { today: day, month } = data;
  const agendamentos = totalDelta(day.comparison);
  const pendentes = pendingDelta(day.by_status.scheduled, day.comparison);
  const ocupacao = pointsDelta(day.occupancy?.comparison?.delta_points);
  const procedimentos = percentDelta(month.comparison?.delta_percent);
  const faturamentoDoDia = percentDelta(day.revenue?.delta_percent);
  const periodoDoMes = formatPeriod(month.period);

  return (
    <div>
      {header(`${today} · ${appointmentsLabel(day.total)}`)}

      <div className="space-y-6">
        <LuxRefreshFailed
          failed={isError}
          message="Não foi possível atualizar os indicadores da clínica. Você está vendo os últimos dados carregados."
          detail={failureMessage(error)}
          action={retry}
        />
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
            delta={ocupacao?.label}
            deltaDir={ocupacao?.dir}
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
            sub={
              procedimentos ? `${periodoDoMes} · vs. mesmo período do mês anterior` : periodoDoMes
            }
            delta={procedimentos?.label}
            deltaDir={procedimentos?.dir}
          />
          {showsFinancial && (
            <ClinicFinancialCards
              date={day.date}
              period={month.period}
              dayDelta={faturamentoDoDia}
              usesCommission={usesCommission}
            />
          )}
        </div>

        {(showsAgenda || showsFinancial) && (
          <div
            className={
              showsFinancial && showsAgenda
                ? "grid items-stretch gap-4 xl:grid-cols-[1.4fr_1fr]"
                : "space-y-6"
            }
          >
            {showsAgenda && <ClinicUpcoming date={day.date} timeZone={timeZone} />}
            {showsFinancial && <ClinicRevenueChart period={month.period} />}
          </div>
        )}

        <ClinicActivity timeZone={timeZone} />
      </div>
    </div>
  );
}

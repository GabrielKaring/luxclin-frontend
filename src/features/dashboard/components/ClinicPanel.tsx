"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import {
  accessRestriction,
  failureMessage,
  isForbidden,
  isUserRetryable,
} from "@/shared/lib/http-error";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  AccessRestrictionNotice,
  Button,
  LuxAccessDenied,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRefreshFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useClinicDashboard } from "../hooks/useClinicDashboard";
import { appointmentsLabel } from "../lib/header";
import { ClinicActivity } from "./ClinicActivity";
import { AGENDA_AND_CHART_GRID } from "./ClinicKpiLayout";
import { ClinicKpis, ClinicMoreKpis } from "./ClinicKpis";
import { ClinicInactiveResources } from "./ClinicInactiveResources";
import { ClinicPanelSkeleton } from "./ClinicPanelSkeleton";
import { ClinicRevenueChart } from "./ClinicRevenueChart";
import { ClinicReviewBanner } from "./ClinicReviewBanner";
import { ClinicUpcoming } from "./ClinicUpcoming";
import { UnfinishedNotice } from "./UnfinishedNotice";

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
    <LuxPageHeader
      title={greeting}
      subtitle={subtitle}
      actions={<NewAppointmentAction />}
      hero
    />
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
        <UnfinishedNotice scope="clinic" timeZone={timeZone} />
        <ClinicReviewBanner />
        <ClinicInactiveResources resources={data.inactive_resources} />
        <ClinicKpis data={data} showsFinancial={showsFinancial} usesCommission={usesCommission} />

        {(showsAgenda || showsFinancial) && (
          <div className={showsFinancial && showsAgenda ? AGENDA_AND_CHART_GRID : "space-y-6"}>
            {showsAgenda && <ClinicUpcoming date={day.date} timeZone={timeZone} />}
            {showsFinancial && <ClinicRevenueChart period={month.period} />}
          </div>
        )}

        <ClinicMoreKpis
          data={data}
          showsFinancial={showsFinancial}
          usesCommission={usesCommission}
        />

        <ClinicActivity timeZone={timeZone} />
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Percent } from "lucide-react";
import { currentPeriod, formatPeriod } from "@/shared/lib/period";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  AccessRestrictionNotice,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxPeriodPicker,
  LuxRetryButton,
} from "@/shared/ui";
import { useCommissions } from "../hooks/useCommissions";
import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { usePreviousSummary } from "../hooks/usePreviousSummary";
import { useProfessionalName } from "../hooks/useProfessionalName";
import { accessRestriction, isForbidden } from "@/shared/lib/http-error";
import { CommissionsExtract } from "./CommissionsExtract";
import { FinancialHeaderActions } from "./FinancialHeaderActions";
import { ManagerCharts } from "./ManagerCharts";
import { ManagerPanel } from "./ManagerPanel";
import { ManagerSummary } from "./ManagerSummary";
import { ModuleAccessDenied } from "./ModuleAccessDenied";
import { ProfessionalFilter } from "./ProfessionalFilter";
import { financialSubtitle, financialTitle } from "../lib/labels";

interface FinancialViewProps {
  usesCommission: boolean;
  initialProfessionalId?: string;
}

interface PanelProps {
  period: string;
  onPeriodChange: (period: string) => void;
  professionalId: string;
  onProfessionalChange: (professionalId: string) => void;
}

export function FinancialView({
  usesCommission,
  initialProfessionalId,
}: Readonly<FinancialViewProps>) {
  const viewsReports = useCan("financial.view-reports");
  const filtersProfessionals = useCan("professionals.view");
  const [period, setPeriod] = useState(currentPeriod);
  const [professionalId, setProfessionalId] = useState(initialProfessionalId ?? "");
  const selectedId = viewsReports && filtersProfessionals ? professionalId : "";

  const panel = {
    period,
    onPeriodChange: setPeriod,
    professionalId: selectedId,
    onProfessionalChange: setProfessionalId,
  };

  const clinic = useCommissions(period, 1);
  const restriction = accessRestriction(clinic.error);
  const forbidden = usesCommission && clinic.isError && isForbidden(clinic.error);
  const moduleDenied = forbidden || restriction !== null;
  const hasHistory = (clinic.data?.totals.commissions_count ?? 0) > 0;
  const offersStatement = (usesCommission || hasHistory) && (!viewsReports || Boolean(selectedId));

  return (
    <div>
      <LuxPageHeader
        title={financialTitle(usesCommission)}
        subtitle={financialSubtitle(usesCommission, viewsReports)}
        actions={
          !moduleDenied &&
          (viewsReports || offersStatement) && (
            <FinancialHeaderActions
              usesCommission={usesCommission}
              offersStatement={offersStatement}
              period={period}
              professionalId={selectedId}
              statementProfessionalId={selectedId}
              totals={clinic.data?.totals}
            />
          )
        }
      />

      {restriction && <AccessRestrictionNotice restriction={restriction} />}
      {!restriction && (usesCommission ? <CommissionsPanel {...panel} /> : <RevenueView {...panel} />)}
    </div>
  );
}

function PanelFilters({
  period,
  onPeriodChange,
  professionalId,
  onProfessionalChange,
}: Readonly<PanelProps>) {
  const viewsReports = useCan("financial.view-reports");
  const filtersProfessionals = useCan("professionals.view");
  const showsFilter = viewsReports && filtersProfessionals;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <LuxPeriodPicker value={period} onChange={onPeriodChange} />
      {showsFilter && <ProfessionalFilter value={professionalId} onChange={onProfessionalChange} />}
    </div>
  );
}

function CommissionsPanel(props: Readonly<PanelProps>) {
  const { period, professionalId } = props;
  const viewsReports = useCan("financial.view-reports");
  const extract = useCommissions(period, 1, professionalId);

  if (extract.isError && isForbidden(extract.error)) return <ModuleAccessDenied />;

  return (
    <div className="space-y-6">
      <PanelFilters {...props} />

      {viewsReports && <ManagerPanel period={period} professionalId={professionalId} />}

      {viewsReports && <ManagerCharts period={period} professionalId={professionalId} />}

      <CommissionsExtract
        period={period}
        professionalId={professionalId}
        showProfessional={viewsReports}
      />
    </div>
  );
}

function RevenueView(props: Readonly<PanelProps>) {
  const { period, professionalId } = props;
  const viewsReports = useCan("financial.view-reports");
  const history = useCommissions(period, 1);
  const forbidden = history.isError && isForbidden(history.error);

  if (forbidden && !viewsReports) return <ModuleAccessDenied />;

  const totals = history.data?.totals;
  const hasHistory = (totals?.commissions_count ?? 0) > 0;
  const unread = history.isPending || (history.isError && !forbidden);

  return (
    <div className="space-y-6">
      <PanelFilters {...props} />

      {viewsReports && (
        <ClinicRevenueCard
          period={period}
          professionalId={professionalId}
          showCommissions={hasHistory}
        />
      )}

      {viewsReports && <ManagerCharts period={period} professionalId={professionalId} />}

      {viewsReports && hasHistory && totals?.period_status !== "paid" && (
        <p className="text-body-sm text-neutral-600">
          Com a remuneração por comissão desligada, este período fica só para consulta — não há
          fechamento a fazer.
        </p>
      )}

      {hasHistory && (
        <CommissionsExtract
          period={period}
          professionalId={professionalId}
          showProfessional={viewsReports}
        />
      )}

      {history.isError && !forbidden && (
        <LuxLoadFailed
          message="Não foi possível verificar se este período tem comissão registrada."
          action={<LuxRetryButton isFetching={history.isFetching} onRetry={history.refetch} />}
        />
      )}

      {!unread && !hasHistory && !viewsReports && (
        <LuxEmptyState
          icon={<Percent className="size-6" />}
          title="Esta clínica não trabalha com comissão"
          message={`Os atendimentos não geram comissão, e nenhuma foi registrada em ${formatPeriod(period)}.`}
        />
      )}
    </div>
  );
}

function ClinicRevenueCard({
  period,
  professionalId,
  showCommissions,
}: Readonly<{ period: string; professionalId: string; showCommissions: boolean }>) {
  const { data, isError, error, isFetching, refetch } = useFinancialSummary(period, professionalId);
  const previous = usePreviousSummary(period, professionalId);
  const professionalName = useProfessionalName(professionalId);

  if (isError && isForbidden(error)) return <ModuleAccessDenied />;

  return (
    <ManagerSummary
      summary={data}
      previous={previous}
      period={period}
      isError={isError}
      error={error}
      isFetching={isFetching}
      onRetry={refetch}
      usesCommission={showCommissions}
      filtered={Boolean(professionalId)}
      professionalName={professionalName}
    />
  );
}

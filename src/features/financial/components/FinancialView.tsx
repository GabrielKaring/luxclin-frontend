"use client";

import { useState } from "react";
import { Percent } from "lucide-react";
import { currentPeriod, formatPeriod } from "@/shared/lib/period";
import {
  LuxAccessDenied,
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
import { isForbidden } from "@/shared/lib/financial/errors";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExportAction } from "./CommissionsExportAction";
import { CommissionsExtract } from "./CommissionsExtract";
import { ExportAction } from "./ExportAction";
import { ManagerCharts } from "./ManagerCharts";
import { ManagerPanel } from "./ManagerPanel";
import { ManagerSummary } from "./ManagerSummary";
import { ProfessionalFilter } from "./ProfessionalFilter";
import { financialSubtitle, financialTitle } from "../lib/labels";

interface FinancialViewProps {
  isManager: boolean;
  usesCommission: boolean;
  initialProfessionalId?: string;
}

interface PanelProps {
  isManager: boolean;
  period: string;
  onPeriodChange: (period: string) => void;
  professionalId: string;
  onProfessionalChange: (professionalId: string) => void;
}

export function FinancialView({
  isManager,
  usesCommission,
  initialProfessionalId,
}: Readonly<FinancialViewProps>) {
  const [period, setPeriod] = useState(currentPeriod);
  const [professionalId, setProfessionalId] = useState(initialProfessionalId ?? "");

  const panel = {
    isManager,
    period,
    onPeriodChange: setPeriod,
    professionalId: isManager ? professionalId : "",
    onProfessionalChange: setProfessionalId,
  };

  const clinic = useCommissions(period, 1);
  const moduleDenied = usesCommission && clinic.isError && isForbidden(clinic.error);
  const offersStatement = usesCommission && (!isManager || Boolean(professionalId));

  return (
    <div>
      <LuxPageHeader
        title={financialTitle(usesCommission)}
        subtitle={financialSubtitle(usesCommission, isManager)}
        actions={
          !moduleDenied &&
          (isManager || offersStatement) && (
            <>
              {isManager && <ExportAction period={period} professionalId={professionalId} />}
              {isManager && !usesCommission && (
                <ExportAction period={period} professionalId={professionalId} format="pdf" />
              )}
              {offersStatement && (
                <CommissionsExportAction period={period} professionalId={panel.professionalId} />
              )}
              {isManager && usesCommission && (
                <ClosePeriodAction period={period} totals={clinic.data?.totals} />
              )}
            </>
          )
        }
      />

      {usesCommission ? <CommissionsPanel {...panel} /> : <RevenueView {...panel} />}
    </div>
  );
}

function PanelFilters({
  isManager,
  period,
  onPeriodChange,
  professionalId,
  onProfessionalChange,
}: Readonly<PanelProps>) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <LuxPeriodPicker value={period} onChange={onPeriodChange} />
      {isManager && <ProfessionalFilter value={professionalId} onChange={onProfessionalChange} />}
    </div>
  );
}

function ModuleAccessDenied() {
  return (
    <LuxAccessDenied
      title="Você não tem acesso ao módulo financeiro"
      message="Fale com um administrador da clínica se precisar deste acesso."
    />
  );
}

function CommissionsPanel(props: Readonly<PanelProps>) {
  const { isManager, period, professionalId } = props;
  const extract = useCommissions(period, 1, professionalId);

  if (extract.isError && isForbidden(extract.error)) return <ModuleAccessDenied />;

  return (
    <div className="space-y-6">
      <PanelFilters {...props} />

      {isManager && <ManagerPanel period={period} professionalId={professionalId} />}

      {isManager && <ManagerCharts period={period} professionalId={professionalId} />}

      <CommissionsExtract
        period={period}
        professionalId={professionalId}
        showProfessional={isManager}
      />
    </div>
  );
}

function RevenueView(props: Readonly<PanelProps>) {
  const { isManager, period, professionalId } = props;
  const history = useCommissions(period, 1);
  const forbidden = history.isError && isForbidden(history.error);

  if (forbidden && !isManager) return <ModuleAccessDenied />;

  const totals = history.data?.totals;
  const hasHistory = (totals?.commissions_count ?? 0) > 0;
  const unread = history.isPending || (history.isError && !forbidden);

  return (
    <div className="space-y-6">
      <PanelFilters {...props} />

      {isManager && (
        <ClinicRevenueCard
          period={period}
          professionalId={professionalId}
          showCommissions={hasHistory}
        />
      )}

      {isManager && <ManagerCharts period={period} professionalId={professionalId} />}

      {isManager && hasHistory && totals?.period_status !== "paid" && (
        <p className="text-body-sm text-neutral-600">
          Com a remuneração por comissão desligada, este período fica só para consulta — não há
          fechamento a fazer.
        </p>
      )}

      {hasHistory && (
        <CommissionsExtract
          period={period}
          professionalId={professionalId}
          showProfessional={isManager}
        />
      )}

      {history.isError && !forbidden && (
        <LuxLoadFailed
          message="Não foi possível verificar se este período tem comissão registrada."
          action={<LuxRetryButton isFetching={history.isFetching} onRetry={history.refetch} />}
        />
      )}

      {!unread && !hasHistory && !isManager && (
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
  const { data, isError, error } = useFinancialSummary(period, professionalId);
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
      usesCommission={showCommissions}
      filtered={Boolean(professionalId)}
      professionalName={professionalName}
    />
  );
}

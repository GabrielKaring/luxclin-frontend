"use client";

import { useState } from "react";
import { Percent } from "lucide-react";
import { currentPeriod, formatPeriod } from "@/shared/lib/period";
import { Button, LuxAccessDenied, LuxEmptyState, LuxLoadFailed, LuxPeriodPicker } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { useProfessionalName } from "../hooks/useProfessionalName";
import { isForbidden } from "@/shared/lib/financial/errors";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExtract } from "./CommissionsExtract";
import { ExportAction } from "./ExportAction";
import { ManagerCharts } from "./ManagerCharts";
import { ManagerSummary } from "./ManagerSummary";
import { ProfessionalFilter } from "./ProfessionalFilter";

interface FinancialViewProps {
  isManager: boolean;
  usesCommission: boolean;
}

interface PanelProps {
  isManager: boolean;
  period: string;
  onPeriodChange: (period: string) => void;
  professionalId: string;
  onProfessionalChange: (professionalId: string) => void;
}

export function FinancialView({ isManager, usesCommission }: Readonly<FinancialViewProps>) {
  const [period, setPeriod] = useState(currentPeriod);
  const [professionalId, setProfessionalId] = useState("");

  const panel = {
    isManager,
    period,
    onPeriodChange: setPeriod,
    professionalId: isManager ? professionalId : "",
    onProfessionalChange: setProfessionalId,
  };

  if (!usesCommission) return <RevenueView {...panel} />;

  return <CommissionsPanel {...panel} />;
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
      {isManager && <ExportAction period={period} professionalId={professionalId} />}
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
          action={<Button onClick={() => history.refetch()}>Tentar novamente</Button>}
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

function ManagerPanel({
  period,
  professionalId,
}: Readonly<{ period: string; professionalId: string }>) {
  const { data, isError, error } = useFinancialSummary(period, professionalId);
  const totals = useCommissionsSummary(period);
  const professionalName = useProfessionalName(professionalId);

  if (isError && isForbidden(error)) return null;

  return (
    <div className="space-y-4">
      <ManagerSummary
        summary={data}
        period={period}
        isError={isError}
        error={error}
        usesCommission
        filtered={Boolean(professionalId)}
        professionalName={professionalName}
      />
      <ClosePeriodAction period={period} totals={totals} filtered={Boolean(professionalId)} />
    </div>
  );
}

function ClinicRevenueCard({
  period,
  professionalId,
  showCommissions,
}: Readonly<{ period: string; professionalId: string; showCommissions: boolean }>) {
  const { data, isError, error } = useFinancialSummary(period, professionalId);
  const professionalName = useProfessionalName(professionalId);

  if (isError && isForbidden(error)) return <ModuleAccessDenied />;

  return (
    <ManagerSummary
      summary={data}
      period={period}
      isError={isError}
      error={error}
      usesCommission={showCommissions}
      filtered={Boolean(professionalId)}
      professionalName={professionalName}
    />
  );
}

"use client";

import { useState } from "react";
import { Percent } from "lucide-react";
import { currentPeriod, formatPeriod } from "@/shared/lib/period";
import { Button, LuxAccessDenied, LuxEmptyState, LuxLoadFailed, LuxPeriodPicker } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { useFinancialSummary } from "../hooks/useFinancialSummary";
import { isForbidden } from "../lib/errors";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExtract } from "./CommissionsExtract";
import { ManagerSummary } from "./ManagerSummary";

interface FinancialViewProps {
  isManager: boolean;
  usesCommission: boolean;
}

export function FinancialView({ isManager, usesCommission }: Readonly<FinancialViewProps>) {
  const [period, setPeriod] = useState(currentPeriod);

  if (!usesCommission) {
    return <RevenueView isManager={isManager} period={period} onPeriodChange={setPeriod} />;
  }

  return <CommissionsPanel isManager={isManager} period={period} onPeriodChange={setPeriod} />;
}

function ModuleAccessDenied() {
  return (
    <LuxAccessDenied
      title="Você não tem acesso ao módulo financeiro"
      message="Fale com um administrador da clínica se precisar deste acesso."
    />
  );
}

function CommissionsPanel({
  isManager,
  period,
  onPeriodChange,
}: Readonly<{
  isManager: boolean;
  period: string;
  onPeriodChange: (period: string) => void;
}>) {
  const extract = useCommissions(period, 1);

  if (extract.isError && isForbidden(extract.error)) return <ModuleAccessDenied />;

  return (
    <div className="space-y-6">
      <LuxPeriodPicker value={period} onChange={onPeriodChange} />

      {isManager && <ManagerPanel period={period} />}

      <CommissionsExtract period={period} showProfessional={isManager} />
    </div>
  );
}

function RevenueView({
  isManager,
  period,
  onPeriodChange,
}: Readonly<{
  isManager: boolean;
  period: string;
  onPeriodChange: (period: string) => void;
}>) {
  const history = useCommissions(period, 1);
  const forbidden = history.isError && isForbidden(history.error);

  if (forbidden && !isManager) return <ModuleAccessDenied />;

  const totals = history.data?.totals;
  const hasHistory = (totals?.commissions_count ?? 0) > 0;
  // Dizer que o mês não teve comissão exige o backend ter dito isso. Carregar e
  // falhar não são ausência, e afirmá-la é o engano que esta tela veio desfazer.
  const unread = history.isPending || (history.isError && !forbidden);

  return (
    <div className="space-y-6">
      <LuxPeriodPicker value={period} onChange={onPeriodChange} />

      {/* Os números de comissão descrevem o período, não o modo de hoje: o mês
          que gerou comissão mostra os dele; o que não gerou fica só no
          faturamento. Fechar, não — com a chave desligada não há o que fechar. */}
      {isManager && <ClinicRevenueCard period={period} showCommissions={hasHistory} />}

      {isManager && hasHistory && totals?.period_status !== "paid" && (
        <p className="text-body-sm text-neutral-600">
          Com a remuneração por comissão desligada, este período fica só para consulta — não há
          fechamento a fazer.
        </p>
      )}

      {hasHistory && <CommissionsExtract period={period} showProfessional={isManager} />}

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

function ManagerPanel({ period }: Readonly<{ period: string }>) {
  const { data, isError, error } = useFinancialSummary(period);
  const totals = useCommissionsSummary(period);

  if (isError && isForbidden(error)) return null;

  return (
    <div className="space-y-4">
      <ManagerSummary summary={data} period={period} isError={isError} usesCommission />
      <ClosePeriodAction period={period} totals={totals} />
    </div>
  );
}

function ClinicRevenueCard({
  period,
  showCommissions,
}: Readonly<{ period: string; showCommissions: boolean }>) {
  const { data, isError, error } = useFinancialSummary(period);

  if (isError && isForbidden(error)) return <ModuleAccessDenied />;

  return (
    <ManagerSummary
      summary={data}
      period={period}
      isError={isError}
      usesCommission={showCommissions}
    />
  );
}

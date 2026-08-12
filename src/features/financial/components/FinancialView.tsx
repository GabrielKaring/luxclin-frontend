"use client";

import { useState } from "react";
import { Percent } from "lucide-react";
import { currentPeriod } from "@/shared/lib/period";
import { LuxAccessDenied, LuxEmptyState, LuxPeriodPicker } from "@/shared/ui";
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
    return isManager ? (
      <div className="space-y-6">
        <LuxPeriodPicker value={period} onChange={setPeriod} />
        <RevenuePanel period={period} />
      </div>
    ) : (
      <LuxEmptyState
        icon={<Percent className="size-6" />}
        title="Esta clínica não trabalha com comissão"
        message="Os atendimentos não geram comissão, por isso não há extrato para nenhum período."
      />
    );
  }

  return <CommissionsPanel isManager={isManager} period={period} onPeriodChange={setPeriod} />;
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

  if (extract.isError && isForbidden(extract.error)) {
    return (
      <LuxAccessDenied
        title="Você não tem acesso ao módulo financeiro"
        message="Fale com um administrador da clínica se precisar deste acesso."
      />
    );
  }

  return (
    <div className="space-y-6">
      <LuxPeriodPicker value={period} onChange={onPeriodChange} />

      {isManager && <ManagerPanel period={period} />}

      <CommissionsExtract period={period} showProfessional={isManager} />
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

function RevenuePanel({ period }: Readonly<{ period: string }>) {
  const { data, isError, error } = useFinancialSummary(period);

  if (isError && isForbidden(error)) {
    return (
      <LuxAccessDenied
        title="Você não tem acesso ao módulo financeiro"
        message="Fale com um administrador da clínica se precisar deste acesso."
      />
    );
  }

  return (
    <ManagerSummary
      summary={data}
      period={period}
      isError={isError}
      usesCommission={false}
    />
  );
}

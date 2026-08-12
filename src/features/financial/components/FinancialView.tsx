"use client";

import { useState } from "react";
import { currentPeriod } from "@/shared/lib/period";
import { LuxAccessDenied, LuxPeriodPicker } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { useFinancialSummary } from "../hooks/useFinancialSummary";
import { isForbidden } from "../lib/errors";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExtract } from "./CommissionsExtract";
import { ManagerSummary } from "./ManagerSummary";

interface FinancialViewProps {
  isManager: boolean;
}

export function FinancialView({ isManager }: Readonly<FinancialViewProps>) {
  const [period, setPeriod] = useState(currentPeriod);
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
      <LuxPeriodPicker value={period} onChange={setPeriod} />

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
      <ManagerSummary summary={data} period={period} isError={isError} />
      <ClosePeriodAction period={period} totals={totals} />
    </div>
  );
}

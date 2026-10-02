"use client";

import type { CommissionTotals } from "@/shared/types/financial";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExportAction } from "./CommissionsExportAction";
import { ExportAction } from "./ExportAction";

interface FinancialHeaderActionsProps {
  isManager: boolean;
  usesCommission: boolean;
  offersStatement: boolean;
  period: string;
  professionalId: string;
  statementProfessionalId: string;
  totals?: CommissionTotals;
}

export function FinancialHeaderActions({
  isManager,
  usesCommission,
  offersStatement,
  period,
  professionalId,
  statementProfessionalId,
  totals,
}: Readonly<FinancialHeaderActionsProps>) {
  return (
    <>
      {isManager && <ExportAction period={period} professionalId={professionalId} />}
      {isManager && !usesCommission && (
        <ExportAction period={period} professionalId={professionalId} format="pdf" />
      )}
      {offersStatement && (
        <CommissionsExportAction period={period} professionalId={statementProfessionalId} />
      )}
      {isManager && usesCommission && <ClosePeriodAction period={period} totals={totals} />}
    </>
  );
}

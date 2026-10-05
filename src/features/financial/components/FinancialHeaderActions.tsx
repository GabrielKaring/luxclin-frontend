"use client";

import { useCan } from "@/shared/providers/permissions-provider";
import type { CommissionTotals } from "@/shared/types/financial";
import { ClosePeriodAction } from "./ClosePeriodAction";
import { CommissionsExportAction } from "./CommissionsExportAction";
import { ExportAction } from "./ExportAction";

interface FinancialHeaderActionsProps {
  usesCommission: boolean;
  offersStatement: boolean;
  period: string;
  professionalId: string;
  statementProfessionalId: string;
  totals?: CommissionTotals;
}

export function FinancialHeaderActions({
  usesCommission,
  offersStatement,
  period,
  professionalId,
  statementProfessionalId,
  totals,
}: Readonly<FinancialHeaderActionsProps>) {
  const viewsReports = useCan("financial.view-reports");

  return (
    <>
      {viewsReports && <ExportAction period={period} professionalId={professionalId} />}
      {viewsReports && !usesCommission && (
        <ExportAction period={period} professionalId={professionalId} format="pdf" />
      )}
      {offersStatement && (
        <CommissionsExportAction period={period} professionalId={statementProfessionalId} />
      )}
      {viewsReports && usesCommission && <ClosePeriodAction period={period} totals={totals} />}
    </>
  );
}

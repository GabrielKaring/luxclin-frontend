"use client";

import { useFinancialSummary } from "@/shared/hooks/useFinancialSummary";
import { isClosedPeriod, shiftPeriod } from "@/shared/lib/period";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { FinancialSummary } from "@/shared/types/financial";

export interface PreviousSummary {
  period: string;
  summary: FinancialSummary;
}

export function usePreviousSummary(
  period: string,
  professionalId: string,
): PreviousSummary | undefined {
  const closed = isClosedPeriod(period, useClinicTimezone());
  const previousPeriod = shiftPeriod(period, -1);
  const { data } = useFinancialSummary(previousPeriod, professionalId, { enabled: closed });

  if (!closed || !data) return undefined;

  return { period: previousPeriod, summary: data };
}

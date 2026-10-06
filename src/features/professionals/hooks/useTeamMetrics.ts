"use client";

import { useRevenueByProfessional } from "@/shared/hooks/useRevenueByProfessional";
import { currentPeriodAt, shiftPeriod } from "@/shared/lib/period";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

export function useTeamMetrics({ enabled = true }: { enabled?: boolean } = {}) {
  const period = currentPeriodAt(useClinicTimezone());
  const current = useRevenueByProfessional(period, { enabled });
  const previous = useRevenueByProfessional(shiftPeriod(period, -1), { enabled });

  return { period, current, previous };
}

export type TeamMetrics = ReturnType<typeof useTeamMetrics>;

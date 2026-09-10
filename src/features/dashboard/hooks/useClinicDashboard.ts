"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { CLINIC_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { ClinicDashboard } from "@/shared/types/dashboard";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import { DashboardLoadError } from "../lib/errors";
import { normalizeClinicDashboard } from "../lib/normalize";

export function useClinicDashboard() {
  return useQuery<ClinicDashboard>({
    queryKey: [CLINIC_DASHBOARD_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/dashboard");
      if (!response.ok) {
        throw new DashboardLoadError(
          response.status,
          "Não foi possível carregar os indicadores da clínica.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeClinicDashboard(body.data);
    },
    staleTime: DASHBOARD_STALE_TIME,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

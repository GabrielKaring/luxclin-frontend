"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { CLINIC_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import type { ClinicDashboard } from "@/shared/types/dashboard";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import { normalizeClinicDashboard } from "../lib/normalize";

export function useClinicDashboard() {
  return useQuery<ClinicDashboard>({
    queryKey: [CLINIC_DASHBOARD_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/dashboard");
      if (!response.ok) {
        throw await httpLoadError(
          response,
          "Não foi possível carregar os indicadores da clínica.",
        );
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeClinicDashboard(body.data);
    },
    staleTime: DASHBOARD_STALE_TIME,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

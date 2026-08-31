"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { PROFESSIONAL_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import type { ProfessionalDashboard } from "@/shared/types/dashboard";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import { DashboardLoadError, isRetryable } from "../lib/errors";
import { type ApiProfessionalDashboard, normalizeProfessionalDashboard } from "../lib/normalize";

export function useProfessionalDashboard() {
  return useQuery<ProfessionalDashboard>({
    queryKey: [PROFESSIONAL_DASHBOARD_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/dashboard/professional");
      if (!response.ok) {
        throw new DashboardLoadError(
          response.status,
          "Não foi possível carregar os seus indicadores.",
        );
      }

      const body = (await response.json()) as { data: ApiProfessionalDashboard };

      return normalizeProfessionalDashboard(body.data);
    },
    staleTime: DASHBOARD_STALE_TIME,
    retry: (count, error) => isRetryable(error) && count < 1,
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { PROFESSIONAL_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import type { ProfessionalDashboard } from "@/shared/types/dashboard";
import { DASHBOARD_STALE_TIME } from "../lib/cache";
import { normalizeProfessionalDashboard } from "../lib/normalize";

export function useProfessionalDashboard() {
  return useQuery<ProfessionalDashboard>({
    queryKey: [PROFESSIONAL_DASHBOARD_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/dashboard/professional");
      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar os seus indicadores.");
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeProfessionalDashboard(body.data);
    },
    staleTime: DASHBOARD_STALE_TIME,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

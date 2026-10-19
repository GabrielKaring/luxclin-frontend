"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { DASHBOARD_ACTIVITY_KEY } from "@/shared/lib/queryKeys";
import type { AppointmentActivityEntry } from "@/shared/types/dashboard";
import { normalizeDashboardActivity } from "../lib/activity";

export function useDashboardActivity(limit: number) {
  return useQuery<AppointmentActivityEntry[]>({
    queryKey: [DASHBOARD_ACTIVITY_KEY, limit],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/dashboard/activity?limit=${limit}`);
      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar a atividade.");
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeDashboardActivity(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

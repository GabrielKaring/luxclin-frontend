"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { DASHBOARD_ACTIVITY_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { AppointmentActivityEntry } from "@/shared/types/dashboard";
import { normalizeDashboardActivity } from "../lib/activity";
import { DashboardLoadError } from "../lib/errors";

export function useDashboardActivity(limit: number) {
  return useQuery<AppointmentActivityEntry[]>({
    queryKey: [DASHBOARD_ACTIVITY_KEY, limit],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/dashboard/activity?limit=${limit}`);
      if (!response.ok) {
        throw new DashboardLoadError(
          response.status,
          "Não foi possível carregar a atividade.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeDashboardActivity(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

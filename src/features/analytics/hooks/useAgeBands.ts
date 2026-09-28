"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { analyticsLoadError } from "@/shared/lib/analytics/errors";
import { normalizeAgeBands } from "@/shared/lib/analytics/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { AGE_BANDS_KEY } from "@/shared/lib/queryKeys";
import type { AgeBand } from "@/shared/types/analytics";

export function useAgeBands() {
  return useQuery<AgeBand[]>({
    queryKey: [AGE_BANDS_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/analytics/age-bands");
      if (!response.ok) {
        throw await analyticsLoadError(response, "Erro ao carregar as faixas etárias.");
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeAgeBands(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

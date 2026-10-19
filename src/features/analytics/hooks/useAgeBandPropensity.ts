"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { analyticsLoadError } from "@/shared/lib/analytics/errors";
import {
  type ApiAgeBandRecommendation,
  normalizeAgeBandRecommendation,
} from "@/shared/lib/analytics/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { AGE_BAND_PROPENSITY_KEY } from "@/shared/lib/queryKeys";
import type { AgeBandRecommendation } from "@/shared/types/analytics";

export function useAgeBandPropensity(ageBand: string | null) {
  return useQuery<AgeBandRecommendation>({
    queryKey: [AGE_BAND_PROPENSITY_KEY, ageBand],
    queryFn: async () => {
      const params = new URLSearchParams({ age_band: ageBand ?? "" });

      const response = await api(`/api/proxy/api/v1/analytics/procedure-propensity?${params}`);
      if (!response.ok) {
        throw await analyticsLoadError(response, "Erro ao carregar as recomendações da faixa.");
      }

      const body = (await response.json()) as { data?: ApiAgeBandRecommendation | null } | null;

      return normalizeAgeBandRecommendation(body?.data);
    },
    enabled: Boolean(ageBand),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

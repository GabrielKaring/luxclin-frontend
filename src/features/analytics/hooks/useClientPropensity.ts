"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { analyticsLoadError } from "@/shared/lib/analytics/errors";
import {
  type ApiClientRecommendation,
  normalizeClientRecommendation,
} from "@/shared/lib/analytics/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { CLIENT_PROPENSITY_KEY } from "@/shared/lib/queryKeys";
import type { ClientRecommendation } from "@/shared/types/analytics";

export function useClientPropensity(clientId: string | null) {
  return useQuery<ClientRecommendation>({
    queryKey: [CLIENT_PROPENSITY_KEY, clientId],
    queryFn: async () => {
      const id = encodeURIComponent(clientId ?? "");

      const response = await api(`/api/proxy/api/v1/analytics/procedure-propensity/clients/${id}`);
      if (!response.ok) {
        throw await analyticsLoadError(response, "Erro ao carregar as recomendações do paciente.");
      }

      const body = (await response.json()) as { data?: ApiClientRecommendation | null } | null;

      return normalizeClientRecommendation(body?.data);
    },
    enabled: Boolean(clientId),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

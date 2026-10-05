"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { REVENUE_BY_PROFESSIONAL_KEY } from "@/shared/lib/queryKeys";
import type { ProfessionalRevenue } from "@/shared/types/financial";
import { CommissionsLoadError } from "@/shared/lib/financial/errors";
import {
  type ApiProfessionalRevenue,
  normalizeProfessionalRevenue,
} from "@/shared/lib/financial/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

export function useRevenueByProfessional(
  period: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery<ProfessionalRevenue[]>({
    queryKey: [REVENUE_BY_PROFESSIONAL_KEY, period],
    enabled,
    queryFn: async () => {
      const params = new URLSearchParams({ period });

      const response = await api(`/api/proxy/api/v1/financial/revenue-by-professional?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(
          response.status,
          "Erro ao carregar a repartição por profissional.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: ApiProfessionalRevenue[] };

      return normalizeProfessionalRevenue(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

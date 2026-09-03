"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { FINANCIAL_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import type { FinancialSummary } from "@/shared/types/financial";
import { CommissionsLoadError, isRetryable } from "@/shared/lib/financial/errors";
import {
  type ApiFinancialSummary,
  normalizeSummary,
} from "@/shared/lib/financial/normalize";

export function useFinancialSummary(period: string, professionalId = "", staleTime?: number) {
  return useQuery<FinancialSummary>({
    queryKey: [FINANCIAL_SUMMARY_KEY, period, professionalId],
    queryFn: async () => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/financial/summary?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(response.status, "Erro ao carregar o resumo do período.");
      }

      const body = (await response.json()) as { data: ApiFinancialSummary };

      return normalizeSummary(body.data);
    },
    ...(staleTime !== undefined && { staleTime }),
    retry: (count, error) => isRetryable(error) && count < 1,
  });
}

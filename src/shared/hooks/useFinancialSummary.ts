"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { FINANCIAL_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import type { FinancialSummary } from "@/shared/types/financial";
import { CommissionsLoadError } from "@/shared/lib/financial/errors";
import {
  type ApiFinancialSummary,
  normalizeSummary,
} from "@/shared/lib/financial/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

interface FinancialSummaryOptions {
  staleTime?: number;
  enabled?: boolean;
}

export function useFinancialSummary(
  period: string,
  professionalId = "",
  { staleTime, enabled = true }: FinancialSummaryOptions = {},
) {
  return useQuery<FinancialSummary>({
    queryKey: [FINANCIAL_SUMMARY_KEY, period, professionalId],
    queryFn: async () => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/financial/summary?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(
          response.status,
          "Erro ao carregar o resumo do período.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: ApiFinancialSummary };

      return normalizeSummary(body.data);
    },
    ...(staleTime !== undefined && { staleTime }),
    enabled,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

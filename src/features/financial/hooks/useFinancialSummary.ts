"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { FINANCIAL_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import type { FinancialSummary } from "@/shared/types/financial";
import { CommissionsLoadError, isRetryable } from "../lib/errors";
import { type ApiFinancialSummary, normalizeSummary } from "../lib/normalize";

export function useFinancialSummary(period: string) {
  return useQuery<FinancialSummary>({
    queryKey: [FINANCIAL_SUMMARY_KEY, period],
    queryFn: async () => {
      const params = new URLSearchParams({ period });

      const response = await api(`/api/proxy/api/v1/financial/summary?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(response.status, "Erro ao carregar o resumo do período.");
      }

      const body = (await response.json()) as { data: ApiFinancialSummary };

      return normalizeSummary(body.data);
    },
    retry: (count, error) => isRetryable(error) && count < 1,
  });
}

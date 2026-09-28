"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { REVENUE_BY_PROCEDURE_KEY } from "@/shared/lib/queryKeys";
import type { ProcedureRevenue } from "@/shared/types/financial";
import { CommissionsLoadError } from "@/shared/lib/financial/errors";
import {
  type ApiProcedureRevenue,
  normalizeProcedureRevenue,
} from "@/shared/lib/financial/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

export function useRevenueByProcedure(period: string, professionalId = "") {
  return useQuery<ProcedureRevenue[]>({
    queryKey: [REVENUE_BY_PROCEDURE_KEY, period, professionalId],
    queryFn: async () => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/financial/revenue-by-procedure?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(
          response.status,
          "Erro ao carregar o faturamento por procedimento.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: ApiProcedureRevenue[] };

      return normalizeProcedureRevenue(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

export type RevenueByProcedureQuery = ReturnType<typeof useRevenueByProcedure>;

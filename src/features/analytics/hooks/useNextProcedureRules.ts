"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { analyticsLoadError } from "@/shared/lib/analytics/errors";
import {
  type ApiNextProcedureRules,
  normalizeNextProcedureRules,
} from "@/shared/lib/analytics/nextProcedure";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { NEXT_PROCEDURE_KEY } from "@/shared/lib/queryKeys";
import type { NextProcedureRules } from "@/shared/types/analytics";

export function useNextProcedureRules(procedureId: string | null, ageBand: string | null) {
  return useQuery<NextProcedureRules>({
    queryKey: [NEXT_PROCEDURE_KEY, procedureId, ageBand],
    queryFn: async () => {
      const params = new URLSearchParams({
        procedure_id: procedureId ?? "",
        age_band: ageBand ?? "",
      });

      const response = await api(`/api/proxy/api/v1/analytics/next-procedure?${params}`);
      if (!response.ok) {
        throw await analyticsLoadError(response, "Erro ao carregar os próximos procedimentos.");
      }

      const body = (await response.json()) as { data?: ApiNextProcedureRules | null } | null;

      return normalizeNextProcedureRules(body?.data);
    },
    enabled: Boolean(procedureId && ageBand),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

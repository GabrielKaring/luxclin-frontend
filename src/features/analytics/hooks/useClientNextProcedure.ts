"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { analyticsLoadError } from "@/shared/lib/analytics/errors";
import {
  type ApiClientNextProcedure,
  normalizeClientNextProcedure,
} from "@/shared/lib/analytics/nextProcedure";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { CLIENT_NEXT_PROCEDURE_KEY } from "@/shared/lib/queryKeys";
import type { ClientNextProcedure } from "@/shared/types/analytics";

export function useClientNextProcedure(clientId: string | null) {
  return useQuery<ClientNextProcedure>({
    queryKey: [CLIENT_NEXT_PROCEDURE_KEY, clientId],
    queryFn: async () => {
      const id = encodeURIComponent(clientId ?? "");

      const response = await api(`/api/proxy/api/v1/analytics/next-procedure/clients/${id}`);
      if (!response.ok) {
        throw await analyticsLoadError(
          response,
          "Erro ao carregar os próximos procedimentos do paciente.",
        );
      }

      const body = (await response.json()) as { data?: ApiClientNextProcedure | null } | null;

      return normalizeClientNextProcedure(body?.data);
    },
    enabled: Boolean(clientId),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

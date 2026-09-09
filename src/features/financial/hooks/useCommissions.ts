"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { COMMISSIONS_KEY } from "@/shared/lib/queryKeys";
import type { CommissionExtract } from "@/shared/types/financial";
import { CommissionsLoadError } from "@/shared/lib/financial/errors";
import {
  type ApiCommission,
  type ApiCommissionMeta,
  normalizeCommission,
  normalizePage,
  normalizeTotals,
} from "@/shared/lib/financial/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

export function useCommissionsSummary(period: string, professionalId = "") {
  const { data } = useCommissions(period, 1, professionalId);
  return data?.totals;
}

export function useCommissions(period: string, page = 1, professionalId = "") {
  return useQuery<CommissionExtract>({
    queryKey: [COMMISSIONS_KEY, period, professionalId, page],
    queryFn: async () => {
      const params = new URLSearchParams({ period, page: String(page) });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/commissions?${params}`);
      if (!response.ok) {
        throw new CommissionsLoadError(
          response.status,
          "Erro ao carregar as comissões.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as {
        data: ApiCommission[];
        meta: ApiCommissionMeta;
      };

      return {
        commissions: body.data.map(normalizeCommission),
        totals: normalizeTotals(body.meta),
        page: normalizePage(body.meta),
      };
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === period && previousQuery?.queryKey[2] === professionalId
        ? previous
        : undefined,
  });
}

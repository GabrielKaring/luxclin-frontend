"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { BILLING_PLANS_KEY } from "@/shared/lib/queryKeys";
import type { BillingPlan } from "@/shared/types/billing";
import { normalizePlans } from "../lib/plans";

export function usePlans() {
  return useQuery<BillingPlan[]>({
    queryKey: [BILLING_PLANS_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/plans");

      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar os planos.");
      }

      const body = (await response.json()) as { data?: unknown } | null;

      return normalizePlans(body?.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

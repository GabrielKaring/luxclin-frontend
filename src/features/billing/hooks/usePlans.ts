"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { BILLING_PLANS_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { BillingPlan } from "@/shared/types/billing";
import { normalizePlans } from "../lib/plans";

export function usePlans() {
  return useQuery<BillingPlan[]>({
    queryKey: [BILLING_PLANS_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/plans");

      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Erro ao carregar os planos.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data?: unknown } | null;

      return normalizePlans(body?.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

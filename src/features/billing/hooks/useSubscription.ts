"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { BillingSubscription } from "@/shared/types/billing";
import { subscriptionFromBody } from "../lib/subscription";

interface SubscriptionOptions {
  refetchInterval?: number | false;
}

export function useSubscription({ refetchInterval }: SubscriptionOptions = {}) {
  return useQuery<BillingSubscription | null>({
    queryKey: ["billing-subscription"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/subscription");

      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar a assinatura.");
      }

      return subscriptionFromBody(await response.json().catch(() => null));
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
    ...(refetchInterval === undefined ? {} : { refetchInterval }),
  });
}

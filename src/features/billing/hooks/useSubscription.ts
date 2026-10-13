"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { BILLING_SUBSCRIPTION_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { BillingSubscription } from "@/shared/types/billing";
import { subscriptionFromBody } from "../lib/subscription";

interface SubscriptionOptions {
  refetchInterval?: number | false;
}

export function useSubscription({ refetchInterval }: SubscriptionOptions = {}) {
  return useQuery<BillingSubscription | null>({
    queryKey: [BILLING_SUBSCRIPTION_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/subscription");

      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Erro ao carregar a assinatura.",
          parseRetryAfterSeconds(response),
        );
      }

      return subscriptionFromBody(await response.json().catch(() => null));
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
    ...(refetchInterval === undefined ? {} : { refetchInterval }),
  });
}

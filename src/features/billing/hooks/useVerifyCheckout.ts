"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError } from "@/shared/lib/http-error";
import { BILLING_SUBSCRIPTION_KEY } from "@/shared/lib/queryKeys";
import type { BillingSubscription } from "@/shared/types/billing";
import { subscriptionFromBody } from "../lib/subscription";

export function useVerifyCheckout() {
  const queryClient = useQueryClient();

  return useMutation<BillingSubscription | null, Error, void>({
    mutationFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/checkout/verify", { method: "POST" });

      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao verificar o pagamento.");
      }

      return subscriptionFromBody(await response.json().catch(() => null));
    },
    onSuccess: (subscription) => {
      queryClient.setQueryData([BILLING_SUBSCRIPTION_KEY], subscription);
    },
  });
}

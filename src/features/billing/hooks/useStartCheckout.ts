"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { navigateToExternal } from "@/shared/lib/navigation";
import type { PlanCode, PlanInterval } from "@/shared/types/billing";
import { checkoutError, checkoutUrl } from "../lib/checkout";
import { forgetCheckoutExpectation } from "../lib/checkoutExpectation";

export interface CheckoutRequest {
  plan: PlanCode;
  interval: PlanInterval;
}

export function useStartCheckout() {
  return useMutation<string, Error, CheckoutRequest>({
    mutationFn: async ({ plan, interval }) => {
      const response = await api("/api/proxy/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });

      if (!response.ok) throw await checkoutError(response);

      return checkoutUrl(await response.json().catch(() => null));
    },
    onSuccess: (url) => {
      forgetCheckoutExpectation();
      navigateToExternal(url);
    },
  });
}

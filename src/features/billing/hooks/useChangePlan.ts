"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { BILLING_SUBSCRIPTION_KEY } from "@/shared/lib/queryKeys";
import { billingActionError } from "../lib/apiError";
import {
  CHANGE_PLAN_MESSAGES,
  changePlanResult,
  type ChangePlanResult,
  type PlanTarget,
} from "../lib/changePlan";
import { useRefreshSubscription } from "./useRefreshSubscription";

const SCHEDULED_MESSAGE = "Troca de plano agendada para o fim do período pago.";

export function useChangePlan() {
  const queryClient = useQueryClient();
  const refresh = useRefreshSubscription();

  return useMutation<ChangePlanResult, Error, PlanTarget>({
    mutationFn: async ({ plan, interval }) => {
      const response = await api("/api/proxy/api/v1/billing/subscription/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });

      if (!response.ok) throw await billingActionError(response, CHANGE_PLAN_MESSAGES);

      return changePlanResult(await response.json().catch(() => null));
    },
    onSuccess: (result) => {
      if (result.kind === "checkout") {
        void queryClient.invalidateQueries({ queryKey: [BILLING_SUBSCRIPTION_KEY] });
        return;
      }

      toast.success(SCHEDULED_MESSAGE);
      refresh();
    },
  });
}

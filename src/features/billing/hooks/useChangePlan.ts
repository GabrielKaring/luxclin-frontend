"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { billingActionError } from "../lib/apiError";
import {
  CHANGE_PLAN_MESSAGES,
  changePlanResult,
  changePlanSuccessMessage,
  type ChangePlanResult,
  type PlanTarget,
} from "../lib/changePlan";
import { useRefreshSubscription } from "./useRefreshSubscription";

export function useChangePlan() {
  const queryClient = useQueryClient();
  const refresh = useRefreshSubscription();
  const timeZone = useClinicTimezone();

  return useMutation<ChangePlanResult, Error, PlanTarget>({
    mutationKey: ["billing-subscription", "change"],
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
        void queryClient.invalidateQueries({ queryKey: ["billing-subscription"] });
        return;
      }

      toast.success(changePlanSuccessMessage(result, timeZone));
      refresh();
    },
  });
}

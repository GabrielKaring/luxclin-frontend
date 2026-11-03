"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/shared/api";
import type { BillingSubscription } from "@/shared/types/billing";
import { billingActionError } from "../lib/apiError";
import { subscriptionFromBody } from "../lib/subscription";
import type { CancelSubscriptionValues } from "../schemas";

export const CANCEL_MESSAGES = {
  conflict: "A assinatura já foi cancelada ou não pode ser cancelada agora.",
  fallback: "Não foi possível cancelar a assinatura. Tente de novo.",
  unavailable:
    "Não foi possível falar com o gateway de pagamento, e a assinatura não foi cancelada. Tente de novo em alguns minutos.",
};

function readSubscription(body: unknown): BillingSubscription | null | undefined {
  try {
    return subscriptionFromBody(body);
  } catch {
    return undefined;
  }
}

function cancelPayload({ reason, comment }: CancelSubscriptionValues) {
  return comment ? { reason, comment } : { reason };
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<BillingSubscription | null | undefined, Error, CancelSubscriptionValues>({
    mutationKey: ["billing-subscription", "cancel"],
    mutationFn: async (values) => {
      const response = await api("/api/proxy/api/v1/billing/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cancelPayload(values)),
      });

      if (!response.ok) throw await billingActionError(response, CANCEL_MESSAGES);

      return readSubscription(await response.json().catch(() => null));
    },
    onSuccess: (subscription) => {
      if (subscription === undefined) {
        void queryClient.invalidateQueries({ queryKey: ["billing-subscription"] });
      } else {
        queryClient.setQueryData(["billing-subscription"], subscription);
      }
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      router.refresh();
      toast.success("Assinatura cancelada. O acesso continua até o fim do período pago.");
    },
  });
}

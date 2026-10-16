"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { billingActionError, billingActionMessage } from "../lib/apiError";
import { useRefreshSubscription } from "./useRefreshSubscription";

const UNDO_MESSAGES = {
  conflict: "Não há troca agendada para desfazer.",
  fallback: "Não foi possível desfazer a troca agendada. Tente de novo.",
};

export function useUndoScheduledChange() {
  const refresh = useRefreshSubscription();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      const response = await api("/api/proxy/api/v1/billing/subscription/scheduled-change", {
        method: "DELETE",
      });

      if (!response.ok) throw await billingActionError(response, UNDO_MESSAGES);
    },
    onSuccess: () => {
      toast.success("Troca agendada desfeita. O plano atual continua valendo.");
      refresh();
    },
    onError: (error) => {
      toast.error(billingActionMessage(error, UNDO_MESSAGES.fallback));
      refresh();
    },
  });
}

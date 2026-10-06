"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import {
  CONNECTION_MESSAGE,
  EmailChangeError,
  emailChangeFailure,
  pendingEmailFrom,
  syncPendingEmail,
} from "../lib/emailChange";

const FALLBACK_MESSAGE = "Não foi possível reenviar o link agora. Tente novamente em instantes.";

export function useResendEmailChange() {
  const queryClient = useQueryClient();

  return useMutation<string | null, Error, void>({
    mutationFn: async () => {
      let response: Response;

      try {
        response = await api("/api/proxy/api/v1/me/email-change/resend", { method: "POST" });
      } catch {
        throw new EmailChangeError(CONNECTION_MESSAGE);
      }

      if (!response.ok) throw await emailChangeFailure(response, FALLBACK_MESSAGE);

      return pendingEmailFrom(response);
    },
    onSuccess: (pendingEmail) => syncPendingEmail(queryClient, pendingEmail),
    onError: (error) => {
      if (error instanceof EmailChangeError && error.code === "RESOURCE_CONFLICT") {
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    },
  });
}

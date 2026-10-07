"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EmailChangeError, requestPendingEmail, syncPendingEmail } from "../lib/emailChange";

const FALLBACK_MESSAGE = "Não foi possível reenviar o link agora. Tente novamente em instantes.";

export function useResendEmailChange() {
  const queryClient = useQueryClient();

  return useMutation<string | null, Error, void>({
    mutationFn: () =>
      requestPendingEmail(
        "/api/proxy/api/v1/me/email-change/resend",
        { method: "POST" },
        FALLBACK_MESSAGE,
      ),
    onSuccess: (pendingEmail) => syncPendingEmail(queryClient, pendingEmail),
    onError: (error) => {
      if (error instanceof EmailChangeError && error.code === "RESOURCE_CONFLICT") {
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    },
  });
}

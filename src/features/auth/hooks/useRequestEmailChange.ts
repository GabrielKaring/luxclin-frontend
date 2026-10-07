"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { requestPendingEmail, syncPendingEmail } from "../lib/emailChange";
import type { EmailChangeSchema } from "../schemas";

const FALLBACK_MESSAGE =
  "Não foi possível pedir a troca de e-mail agora. Tente novamente em instantes.";

export function useRequestEmailChange() {
  const queryClient = useQueryClient();

  return useMutation<string | null, Error, EmailChangeSchema>({
    mutationFn: ({ email, currentPassword }) =>
      requestPendingEmail(
        "/api/proxy/api/v1/me/email-change",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, current_password: currentPassword }),
        },
        FALLBACK_MESSAGE,
      ),
    onSuccess: (pendingEmail) => syncPendingEmail(queryClient, pendingEmail),
  });
}

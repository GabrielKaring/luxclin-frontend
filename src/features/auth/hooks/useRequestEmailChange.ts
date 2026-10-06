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
import type { EmailChangeSchema } from "../schemas";

const FALLBACK_MESSAGE =
  "Não foi possível pedir a troca de e-mail agora. Tente novamente em instantes.";

export function useRequestEmailChange() {
  const queryClient = useQueryClient();

  return useMutation<string | null, Error, EmailChangeSchema>({
    mutationFn: async ({ email, currentPassword }) => {
      let response: Response;

      try {
        response = await api("/api/proxy/api/v1/me/email-change", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, current_password: currentPassword }),
        });
      } catch {
        throw new EmailChangeError(CONNECTION_MESSAGE);
      }

      if (!response.ok) throw await emailChangeFailure(response, FALLBACK_MESSAGE);

      return pendingEmailFrom(response);
    },
    onSuccess: (pendingEmail) => syncPendingEmail(queryClient, pendingEmail),
  });
}

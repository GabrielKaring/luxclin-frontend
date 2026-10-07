"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { CONNECTION_MESSAGE, EmailChangeError, emailChangeFailure } from "../lib/emailChange";

const FALLBACK_MESSAGE =
  "Não foi possível confirmar a troca de e-mail agora. Tente novamente em instantes.";

export function useConfirmEmailChange() {
  return useMutation<void, Error, string>({
    mutationFn: async (token) => {
      let response: Response;

      try {
        response = await api(
          "/api/proxy/api/v1/auth/email-change/confirm",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          },
          false,
        );
      } catch {
        throw new EmailChangeError(CONNECTION_MESSAGE);
      }

      if (!response.ok) throw await emailChangeFailure(response, FALLBACK_MESSAGE);
    },
  });
}

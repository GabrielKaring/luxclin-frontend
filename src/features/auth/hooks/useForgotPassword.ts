"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitSuffix } from "@/shared/lib/throttle";

const FALLBACK_MESSAGE = "Não foi possível enviar o link agora. Tente novamente em instantes.";
const CONNECTION_MESSAGE =
  "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

export function useForgotPassword() {
  return useMutation<void, Error, { email: string }>({
    mutationFn: async ({ email }) => {
      let response: Response;

      try {
        response = await api(
          "/api/proxy/api/v1/auth/forgot-password",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          },
          false,
        );
      } catch {
        throw new Error(CONNECTION_MESSAGE);
      }

      if (response.status === TOO_MANY_REQUESTS) {
        throw new Error(`Muitas tentativas. ${waitSuffix(retryAfterOrDefault(response))}`);
      }

      if (!response.ok) {
        throw new Error(FALLBACK_MESSAGE);
      }
    },
  });
}

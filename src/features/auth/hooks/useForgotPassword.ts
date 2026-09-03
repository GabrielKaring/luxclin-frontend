"use client";

import { useMutation } from "@tanstack/react-query";
import type { ApiErrorBody } from "@/shared/api";

const THROTTLED_MESSAGE = "Muitas tentativas. Aguarde alguns instantes e tente de novo.";
const FALLBACK_MESSAGE = "Não foi possível enviar o link agora. Tente novamente em instantes.";
const CONNECTION_MESSAGE =
  "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

export function useForgotPassword() {
  return useMutation<void, Error, { email: string }>({
    mutationFn: async ({ email }) => {
      let response: Response;

      try {
        response = await fetch("/api/proxy/api/v1/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
      } catch {
        throw new Error(CONNECTION_MESSAGE);
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new Error(
          body.code === "TOO_MANY_REQUESTS" ? THROTTLED_MESSAGE : FALLBACK_MESSAGE
        );
      }
    },
  });
}

"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitSuffix } from "@/shared/lib/throttle";
import type { ResendInviteSchema } from "../schemas";

export function useResendInvite() {
  return useMutation<void, Error, ResendInviteSchema>({
    mutationFn: async (payload) => {
      const response = await api(
        "/api/proxy/api/v1/onboarding/resend",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        false,
      ).catch(() => {
        throw new Error("Não foi possível falar com o servidor. Verifique a conexão.");
      });

      if (response.status === TOO_MANY_REQUESTS) {
        throw new Error(`Você pediu um link há pouco. ${waitSuffix(retryAfterOrDefault(response))}`);
      }

      if (!response.ok) {
        throw new Error("Não foi possível enviar o link agora. Tente de novo em instantes.");
      }
    },
  });
}

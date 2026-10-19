"use client";

import { useMutation } from "@tanstack/react-query";
import { api, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitSuffix } from "@/shared/lib/throttle";

const FALLBACK_MESSAGE = "Não foi possível redefinir a senha agora. Tente novamente em instantes.";
const CONNECTION_MESSAGE =
  "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

export class ResetPasswordError extends Error {
  readonly fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ResetPasswordError";
    this.fields = fields;
  }
}

interface ResetPasswordInput {
  token: string;
  password: string;
  confirmPassword: string;
}

export function useResetPassword() {
  return useMutation<void, Error, ResetPasswordInput>({
    mutationFn: async ({ token, password, confirmPassword }) => {
      let response: Response;

      try {
        response = await api(
          "/api/proxy/api/v1/auth/reset-password",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              token,
              password,
              password_confirmation: confirmPassword,
            }),
          },
          false,
        );
      } catch {
        throw new ResetPasswordError(CONNECTION_MESSAGE);
      }

      if (response.status === TOO_MANY_REQUESTS) {
        throw new ResetPasswordError(
          `Muitas tentativas. ${waitSuffix(retryAfterOrDefault(response))}`,
        );
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new ResetPasswordError(FALLBACK_MESSAGE, parseFieldErrors(body));
      }
    },
  });
}

"use client";

import { useMutation } from "@tanstack/react-query";
import { api, parseFieldErrors, type ApiErrorBody } from "@/shared/api";

const FALLBACK_MESSAGE = "Não foi possível alterar a senha agora. Tente novamente em instantes.";
const CONNECTION_MESSAGE =
  "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

export class ChangePasswordError extends Error {
  readonly fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ChangePasswordError";
    this.fields = fields;
  }
}

interface ChangePasswordInput {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}

export function useChangePassword() {
  return useMutation<void, Error, ChangePasswordInput>({
    mutationFn: async ({ currentPassword, password, confirmPassword }) => {
      let response: Response;

      try {
        response = await api("/api/proxy/api/v1/auth/change-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            current_password: currentPassword,
            password,
            password_confirmation: confirmPassword,
          }),
        });
      } catch {
        throw new ChangePasswordError(CONNECTION_MESSAGE);
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new ChangePasswordError(FALLBACK_MESSAGE, parseFieldErrors(body));
      }
    },
  });
}

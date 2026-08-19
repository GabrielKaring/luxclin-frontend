"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError, parseFieldErrors, type ApiErrorBody } from "@/shared/api";

export interface PortalProfile {
  name: string;
  email: string;
  phone: string | null;
}

const UPDATE_FALLBACK = "Não foi possível salvar seus dados. Tente novamente.";

export class ProfileError extends Error {
  readonly fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string>) {
    super(message);
    this.name = "ProfileError";
    this.fields = fields;
  }
}

export function useUpdatePortalProfile() {
  return useMutation<PortalProfile, Error, { phone: string }>({
    mutationFn: async (input) => {
      const response = await api("/api/proxy/api/v1/portal/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new ProfileError(
          body.code === "VALIDATION_ERROR"
            ? parseApiError(body, UPDATE_FALLBACK)
            : UPDATE_FALLBACK,
          parseFieldErrors(body)
        );
      }

      const body = (await response.json()) as { data: PortalProfile };

      return body.data;
    },
    onSuccess: () => toast.success("Telefone atualizado."),
  });
}

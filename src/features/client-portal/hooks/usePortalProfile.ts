"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { HttpLoadError } from "@/shared/lib/http-error";
import { PORTAL_PROFILE_KEY } from "@/shared/lib/queryKeys";
import { isPortalUnavailable, PORTAL_UNAVAILABLE_MESSAGE } from "../lib/unavailable";

export interface PortalProfile {
  name: string;
  email: string;
  phone: string | null;
}

const READ_FALLBACK = "Não foi possível carregar seus dados. Tente novamente.";
const UPDATE_FALLBACK = "Não foi possível salvar seus dados. Tente novamente.";

export class ProfileError extends Error {
  readonly fields: Record<string, string>;

  constructor(message: string, fields: Record<string, string>) {
    super(message);
    this.name = "ProfileError";
    this.fields = fields;
  }
}

function updateErrorMessage(body: ApiErrorBody): string {
  if (isPortalUnavailable(body.code)) return PORTAL_UNAVAILABLE_MESSAGE;
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, UPDATE_FALLBACK);

  return UPDATE_FALLBACK;
}

export function usePortalProfile() {
  return useQuery<PortalProfile>({
    queryKey: [PORTAL_PROFILE_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/portal/profile");

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new HttpLoadError(
          response.status,
          parseApiError(body, READ_FALLBACK),
          undefined,
          body.code,
        );
      }

      const body = (await response.json()) as { data: PortalProfile };

      return body.data;
    },
  });
}

export function useUpdatePortalProfile() {
  const queryClient = useQueryClient();

  return useMutation<PortalProfile, Error, { phone: string | null }>({
    mutationFn: async (input) => {
      const response = await api("/api/proxy/api/v1/portal/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

        throw new ProfileError(updateErrorMessage(body), parseFieldErrors(body));
      }

      const body = (await response.json()) as { data: PortalProfile };

      return body.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData([PORTAL_PROFILE_KEY], profile);
      toast.success(profile.phone ? "Telefone atualizado." : "Telefone removido.");
    },
  });
}

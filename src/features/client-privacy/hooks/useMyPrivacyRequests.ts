"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorBody, parseApiError } from "@/shared/api";
import { isPortalUnavailable, PORTAL_UNAVAILABLE_MESSAGE } from "@/shared/lib/portal-unavailable";
import type { PrivacyRequestList, PrivacyRequestType } from "@/shared/types/privacyRequest";

const QUERY_KEY = ["my-privacy-requests"];

async function extractError(response: Response, fallback: string): Promise<string> {
  const body = await errorBody(response);
  if (isPortalUnavailable(body.code)) return PORTAL_UNAVAILABLE_MESSAGE;
  if (body.code === "RESOURCE_CONFLICT") {
    return body.message?.trim() ? body.message : fallback;
  }
  return parseApiError(body, fallback);
}

export function useMyPrivacyRequests() {
  return useQuery<PrivacyRequestList>({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/privacy/requests");
      if (!response.ok) throw new Error("Erro ao carregar suas solicitações de privacidade.");
      return response.json();
    },
  });
}

export function useCreatePrivacyRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (type: PrivacyRequestType) => {
      const response = await api("/api/proxy/api/v1/privacy/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao registrar a solicitação."));
      }
      return response.json();
    },
    onSuccess: (_data, type) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success(
        type === "export"
          ? "Solicitação de exportação registrada."
          : "Solicitação de exclusão registrada."
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

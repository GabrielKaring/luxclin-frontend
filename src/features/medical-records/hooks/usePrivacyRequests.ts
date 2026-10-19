"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { PrivacyRequestList } from "@/shared/types/privacyRequest";
import { downloadJson } from "../lib/downloadJson";

async function extractError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  if (body?.code === "RESOURCE_CONFLICT") {
    return body.message ?? fallback;
  }
  return parseApiError(body, fallback);
}

export function usePrivacyRequests(clientId: string) {
  return useQuery<PrivacyRequestList>({
    queryKey: ["privacy-requests", clientId],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/clients/${clientId}`);
      if (!response.ok) throw new Error("Erro ao carregar solicitações de privacidade.");
      return response.json();
    },
    enabled: Boolean(clientId),
  });
}

export function useExecuteExport(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/export`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao executar a exportação."));
      }
      const body = (await response.json()) as { data?: unknown };
      if (body.data === undefined) {
        throw new Error("Erro ao executar a exportação.");
      }
      return body.data;
    },
    onSuccess: (data, requestId) => {
      downloadJson(data, `prontuarios-lgpd-${requestId}.json`);
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Exportação concluída. O download foi iniciado.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useExecuteAnonymize(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/anonymize`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao executar a anonimização."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Anonimização concluída.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

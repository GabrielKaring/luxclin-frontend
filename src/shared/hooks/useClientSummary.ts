"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { ClientNotFoundError, retryUnlessClientNotFound } from "@/shared/lib/clients/errors";
import { httpLoadError } from "@/shared/lib/http-error";
import { CLIENT_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import type { ClientSummary } from "@/shared/types/client";

export function useClientSummary(id: string) {
  return useQuery<ClientSummary>({
    queryKey: [CLIENT_SUMMARY_KEY, id],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${id}/summary`);
      if (response.status === 404) throw new ClientNotFoundError();
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar o resumo do paciente.");
      const body = (await response.json()) as { data: ClientSummary };
      return body.data;
    },
    enabled: Boolean(id),
    retry: retryUnlessClientNotFound,
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { ClientNotFoundError, retryUnlessClientNotFound } from "@/shared/lib/clients/errors";
import { httpLoadError } from "@/shared/lib/http-error";
import { CLIENT_KEY } from "@/shared/lib/queryKeys";
import type { Client } from "@/shared/types/client";

export function useClient(id: string) {
  return useQuery<{ data: Client }>({
    queryKey: [CLIENT_KEY, id],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${encodeURIComponent(id)}`);
      if (response.status === 404) throw new ClientNotFoundError();
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar paciente.");
      return response.json();
    },
    enabled: Boolean(id),
    retry: retryUnlessClientNotFound,
  });
}

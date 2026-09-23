"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import { CLIENT_KEY } from "@/shared/lib/queryKeys";
import type { Client } from "@/shared/types/client";

const clientRetry = (failureCount: number, error: Error) =>
  !(error instanceof ClientNotFoundError) && failureCount < 1;

export function useClient(id: string) {
  return useQuery<{ data: Client }>({
    queryKey: [CLIENT_KEY, id],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${id}`);
      if (response.status === 404) throw new ClientNotFoundError();
      if (!response.ok) throw new Error("Erro ao carregar paciente.");
      return response.json();
    },
    enabled: Boolean(id),
    retry: clientRetry,
  });
}

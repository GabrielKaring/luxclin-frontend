"use client";

import { skipToken, useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable, isNotFound } from "@/shared/lib/http-error";
import { isImportRunning, type ClientImport } from "../lib/clientImport";

const POLL_INTERVAL_MS = 5_000;

export async function fetchClientImport(id: string): Promise<ClientImport> {
  const response = await api(`/api/proxy/api/v1/clients/imports/${id}`);
  if (!response.ok) {
    throw await httpLoadError(response, "Não foi possível consultar a importação de pacientes.");
  }

  const body = (await response.json()) as { data: ClientImport };
  return body.data;
}

export async function storeAcceptedClientImport(
  queryClient: QueryClient,
  accepted: ClientImport,
): Promise<void> {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: ["client-imports", "latest"], exact: true }),
    queryClient.cancelQueries({ queryKey: ["client-imports", accepted.id], exact: true }),
  ]);
  queryClient.setQueryData(["client-imports", "latest"], accepted);
  queryClient.setQueryData(["client-imports", accepted.id], accepted);
}

export async function replaceLatestClientImport(
  queryClient: QueryClient,
  id: string,
  next: ClientImport | null,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ["client-imports", "latest"], exact: true });
  queryClient.setQueryData<ClientImport | null>(["client-imports", "latest"], (current) =>
    current?.id === id ? next : current,
  );
}

export function retryClientImport(failureCount: number, error: Error): boolean {
  return isAutoRetryable(error) && failureCount < 1;
}

export function fetchFreshClientImport(queryClient: QueryClient, id: string) {
  return queryClient.fetchQuery({
    queryKey: ["client-imports", id],
    queryFn: () => fetchClientImport(id),
    staleTime: 0,
    retry: retryClientImport,
  });
}

export async function refreshClientImport(queryClient: QueryClient, id: string): Promise<void> {
  try {
    const fresh = await fetchFreshClientImport(queryClient, id);
    await replaceLatestClientImport(queryClient, id, fresh);
  } catch (error) {
    if (isNotFound(error)) await replaceLatestClientImport(queryClient, id, null);
  }
}

export function useClientImport(id: string | null) {
  return useQuery<ClientImport>({
    queryKey: ["client-imports", id],
    queryFn: id ? () => fetchClientImport(id) : skipToken,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && isImportRunning(status) ? POLL_INTERVAL_MS : false;
    },
    staleTime: 0,
    retry: retryClientImport,
  });
}

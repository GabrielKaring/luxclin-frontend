"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isNotFound } from "@/shared/lib/http-error";
import type { PaginationMeta } from "@/shared/types/client";
import type { ClientImport, ImportRow, ImportRowStatus } from "../lib/clientImport";
import { isResourceConflict } from "../lib/importActionError";
import { replaceLatestClientImport, retryClientImport } from "./useClientImport";

export interface ClientImportRowsPage {
  data: ImportRow[];
  meta: PaginationMeta;
}

interface ClientImportRowsFilter {
  status: ImportRowStatus | null;
  page: number;
}

export function leavesPreview(error: unknown): boolean {
  return isResourceConflict(error) || isNotFound(error);
}

async function markExpired(queryClient: QueryClient, id: string): Promise<void> {
  queryClient.setQueryData<ClientImport>(
    ["client-imports", id],
    (current) => current && { ...current, status: "expired" },
  );
  await queryClient.cancelQueries({ queryKey: ["client-imports", "latest"], exact: true });
  queryClient.setQueryData<ClientImport | null>(["client-imports", "latest"], (current) =>
    current?.id === id ? { ...current, status: "expired" } : current,
  );
}

async function leavePreview(queryClient: QueryClient, id: string, error: unknown): Promise<void> {
  if (isResourceConflict(error)) await markExpired(queryClient, id);
  else if (isNotFound(error)) await replaceLatestClientImport(queryClient, id, null);
}

export function useClientImportRows(id: string, { status, page }: ClientImportRowsFilter) {
  const queryClient = useQueryClient();

  return useQuery<ClientImportRowsPage>({
    queryKey: ["client-imports", id, "rows", { status, page }],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), per_page: "50" });
      if (status) params.set("status", status);

      const response = await api(`/api/proxy/api/v1/clients/imports/${id}/rows?${params}`);
      if (!response.ok) {
        const error = await httpLoadError(
          response,
          "Não foi possível carregar as linhas da prévia.",
        );
        await leavePreview(queryClient, id, error);
        throw error;
      }

      return (await response.json()) as ClientImportRowsPage;
    },
    placeholderData: (previous, previousQuery) => {
      const previousFilter = previousQuery?.queryKey[3] as ClientImportRowsFilter | undefined;
      return previousQuery?.queryKey[1] === id && previousFilter?.status === status
        ? previous
        : undefined;
    },
    retry: retryClientImport,
  });
}

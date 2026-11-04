"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { codeMatches, httpLoadError, HttpLoadError } from "@/shared/lib/http-error";
import { CONFLICT } from "@/shared/lib/http-status";
import type { PaginationMeta } from "@/shared/types/client";
import type { ClientImport, ImportRow, ImportRowStatus } from "../lib/clientImport";
import { retryClientImport } from "./useClientImport";

export interface ClientImportRowsPage {
  data: ImportRow[];
  meta: PaginationMeta;
}

interface ClientImportRowsFilter {
  status: ImportRowStatus | null;
  page: number;
}

function isExpiredConflict(error: unknown): boolean {
  return (
    error instanceof HttpLoadError &&
    codeMatches(error.code, "RESOURCE_CONFLICT", error.status, CONFLICT)
  );
}

function markExpired(queryClient: QueryClient, id: string): void {
  queryClient.setQueryData<ClientImport | null>(["client-imports", "latest"], (current) =>
    current?.id === id ? { ...current, status: "expired" } : current,
  );
  queryClient.setQueryData<ClientImport>(
    ["client-imports", id],
    (current) => current && { ...current, status: "expired" },
  );
}

export function useClientImportRows(id: string, { status, page }: ClientImportRowsFilter) {
  const queryClient = useQueryClient();

  const rows = useQuery<ClientImportRowsPage>({
    queryKey: ["client-imports", id, "rows", { status, page }],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), per_page: "50" });
      if (status) params.set("status", status);

      const response = await api(`/api/proxy/api/v1/clients/imports/${id}/rows?${params}`);
      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar as linhas da prévia.");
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

  const expired = isExpiredConflict(rows.error);

  useEffect(() => {
    if (expired) markExpired(queryClient, id);
  }, [expired, id, queryClient]);

  return rows;
}

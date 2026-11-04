"use client";

import { useCallback, useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isNotFound } from "@/shared/lib/http-error";
import { isImportRunning, type ClientImport } from "../lib/clientImport";
import { fetchClientImport, retryClientImport, useClientImport } from "./useClientImport";
import { useClientImportUpdated, type ClientImportUpdate } from "./useClientImportUpdated";

async function replaceLatest(
  queryClient: QueryClient,
  id: string,
  next: ClientImport | null,
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ["client-imports", "latest"], exact: true });
  queryClient.setQueryData<ClientImport | null>(["client-imports", "latest"], (current) =>
    current?.id === id ? next : current,
  );
}

async function refreshClientImport(queryClient: QueryClient, id: string): Promise<void> {
  try {
    const fresh = await queryClient.fetchQuery({
      queryKey: ["client-imports", id],
      queryFn: () => fetchClientImport(id),
      staleTime: 0,
      retry: retryClientImport,
    });
    await replaceLatest(queryClient, id, fresh);
  } catch (error) {
    if (isNotFound(error)) await replaceLatest(queryClient, id, null);
  }
}

export function useClientImportTracking(current: ClientImport | null, currentUpdatedAt: number) {
  const queryClient = useQueryClient();
  const currentId = current?.id ?? null;
  const trackedId = current && isImportRunning(current.status) ? current.id : null;
  const tracked = useClientImport(trackedId);

  useClientImportUpdated(
    useCallback(
      (event: ClientImportUpdate) => {
        if (event.id !== currentId) return;

        const cached = queryClient.getQueryData<ClientImport>(["client-imports", event.id]);
        if (event.id === trackedId && cached?.status === event.status) {
          queryClient.setQueryData<ClientImport>(["client-imports", event.id], {
            ...cached,
            progress: { processed: event.processed, total: event.total },
          });
          return;
        }

        void refreshClientImport(queryClient, event.id);
      },
      [currentId, trackedId, queryClient],
    ),
  );

  const fresh = tracked.data;
  const freshUpdatedAt = tracked.dataUpdatedAt;

  useEffect(() => {
    if (!fresh || freshUpdatedAt <= currentUpdatedAt) return;
    void replaceLatest(queryClient, fresh.id, fresh);
  }, [fresh, freshUpdatedAt, currentUpdatedAt, queryClient]);

  const completedId = current?.status === "completed" ? current.id : null;

  useEffect(() => {
    if (completedId) void queryClient.invalidateQueries({ queryKey: ["clients"] });
  }, [completedId, queryClient]);

  const lost = trackedId !== null && isNotFound(tracked.error);

  useEffect(() => {
    if (lost && trackedId) void replaceLatest(queryClient, trackedId, null);
  }, [lost, trackedId, queryClient]);
}

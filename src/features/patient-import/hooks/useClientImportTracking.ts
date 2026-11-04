"use client";

import { useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isNotFound } from "@/shared/lib/http-error";
import { isImportRunning, type ClientImport } from "../lib/clientImport";
import {
  refreshClientImport,
  replaceLatestClientImport,
  useClientImport,
} from "./useClientImport";
import { useClientImportUpdated, type ClientImportUpdate } from "./useClientImportUpdated";

function patientsChangedKey(current: ClientImport | null): string | null {
  if (current?.status !== "completed" && current?.status !== "import_failed") return null;

  return `${current.id}:${current.status}`;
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
          if (event.processed < cached.progress.processed) return;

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
    void replaceLatestClientImport(queryClient, fresh.id, fresh);
  }, [fresh, freshUpdatedAt, currentUpdatedAt, queryClient]);

  const finishedKey = patientsChangedKey(current);

  useEffect(() => {
    if (finishedKey) void queryClient.invalidateQueries({ queryKey: ["clients"] });
  }, [finishedKey, queryClient]);

  const lost = trackedId !== null && isNotFound(tracked.error);

  useEffect(() => {
    if (lost && trackedId) void replaceLatestClientImport(queryClient, trackedId, null);
  }, [lost, trackedId, queryClient]);
}

"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { api, NetworkError, parseApiError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { HttpLoadError, httpLoadError } from "@/shared/lib/http-error";
import { FORBIDDEN, NOT_FOUND, NO_CONTENT, TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { navigateToExternal } from "@/shared/lib/navigation";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";
import type { ClientExport, ClientExportStatus } from "@/shared/types/client-export";
import { type ClientExportFinished, useClientExportFinished } from "./useClientExportFinished";

type ExportState = Pick<ClientExport, "id" | "status"> & Partial<Pick<ClientExport, "download_url">>;

const POLL_INTERVAL_MS = 15_000;

const REQUEST_FALLBACK = "Não foi possível pedir a exportação dos pacientes. Tente novamente.";

const REQUEST_MESSAGES: Record<string, string> = {
  FORBIDDEN: "Você não tem permissão para exportar os pacientes.",
};

const LOOKUP_FALLBACK = "Não foi possível consultar a exportação dos pacientes. Tente novamente.";

const EXPIRED_MESSAGE = "Esta exportação venceu. Peça uma nova exportação.";

const UNREACHABLE_EXPORT = new Set([NOT_FOUND, FORBIDDEN]);

class UnreachableExportError extends Error {}

function isPreparing(status: ClientExportStatus): boolean {
  return status === "pending" || status === "processing";
}

async function fetchExport(id: string): Promise<ClientExport> {
  const response = await api(`/api/proxy/api/v1/clients/exports/${id}`);
  if (UNREACHABLE_EXPORT.has(response.status)) throw new UnreachableExportError(LOOKUP_FALLBACK);
  if (!response.ok) throw new Error(LOOKUP_FALLBACK);

  const body = (await response.json()) as { data: ClientExport };
  return body.data;
}

async function pollExport(id: string): Promise<ExportState> {
  try {
    return await fetchExport(id);
  } catch (error) {
    if (error instanceof UnreachableExportError) return { id, status: "failed" };
    throw error;
  }
}

async function replaceLatest(
  queryClient: QueryClient,
  update: (current: ExportState | null | undefined) => ExportState | null | undefined
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: ["client-exports", "latest"], exact: true });
  queryClient.setQueryData<ExportState | null>(["client-exports", "latest"], update);
}

function requestError(response: Response): Promise<HttpLoadError> {
  return httpLoadError(response, (body) => {
    if (response.status === TOO_MANY_REQUESTS) {
      return parseApiError(body, waitMessage(retryAfterOrDefault(response)));
    }

    return REQUEST_MESSAGES[body.code ?? ""] ?? REQUEST_FALLBACK;
  });
}

async function openExport(queryClient: QueryClient, id: string): Promise<void> {
  const fresh = await queryClient.fetchQuery({
    queryKey: ["client-exports", id],
    queryFn: () => fetchExport(id),
    staleTime: 0,
  });

  await replaceLatest(queryClient, (current) => (current?.id === id ? fresh : current));

  if (fresh.status === "ready" && fresh.download_url) {
    navigateToExternal(fresh.download_url);
    return;
  }

  throw new Error(EXPIRED_MESSAGE);
}

function useLatestClientExport() {
  return useQuery<ExportState | null>({
    queryKey: ["client-exports", "latest"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clients/exports/latest");
      if (response.status === NO_CONTENT) return null;
      if (!response.ok) throw new Error(LOOKUP_FALLBACK);

      const body = (await response.json()) as { data: ClientExport };
      return body.data;
    },
  });
}

export function useClientExport() {
  const queryClient = useQueryClient();
  const announced = useRef(new Set<string>());
  const latest = useLatestClientExport();
  const showError = useMutationErrorToast();

  const trackedId = latest.data && isPreparing(latest.data.status) ? latest.data.id : null;

  const tracked = useQuery({
    queryKey: ["client-exports", trackedId],
    queryFn: trackedId ? () => pollExport(trackedId) : skipToken,
    refetchInterval: POLL_INTERVAL_MS,
    staleTime: 0,
  });

  useClientExportFinished(
    useCallback(
      (event: ClientExportFinished) => {
        if (event.id !== trackedId) return;
        void queryClient.refetchQueries({ queryKey: ["client-exports", event.id], exact: true });
      },
      [trackedId, queryClient]
    )
  );

  const download = useMutation<void, Error, string>({
    mutationFn: (id) => openExport(queryClient, id),
    onError: (error) => toast.error(error.message),
  });

  const request = useMutation<ExportState, Error, void>({
    mutationFn: async () => {
      const response = await api("/api/proxy/api/v1/clients/export", { method: "POST" }).catch(
        (cause: unknown) => {
          if (cause instanceof NetworkError) throw cause;
          throw new Error(REQUEST_FALLBACK);
        }
      );
      if (!response.ok) throw await requestError(response);

      const body = (await response.json()) as { data: Pick<ClientExport, "id" | "status"> };
      return body.data;
    },
    onSuccess: (accepted) => replaceLatest(queryClient, () => accepted),
    onError: showError,
  });

  const settled = tracked.data;
  const { mutate: retryRequest } = request;
  const { mutate: downloadExport } = download;

  useEffect(() => {
    if (!settled || isPreparing(settled.status)) return;

    void replaceLatest(queryClient, () => settled);

    if (announced.current.has(settled.id)) return;
    announced.current.add(settled.id);

    if (settled.status === "ready") {
      if (settled.download_url) navigateToExternal(settled.download_url);
      toast.success("Exportação pronta", {
        action: { label: "Baixar", onClick: () => downloadExport(settled.id) },
      });
    }

    if (settled.status === "failed") {
      toast.error("Não foi possível exportar os pacientes", {
        action: { label: "Tentar de novo", onClick: () => retryRequest() },
      });
    }
  }, [settled, queryClient, downloadExport, retryRequest]);

  const readyExport = latest.data?.status === "ready" ? latest.data : null;

  return {
    preparing: request.isPending || trackedId !== null,
    readyExport,
    downloading: download.isPending,
    requestExport: () => request.mutate(),
    downloadExport,
  };
}

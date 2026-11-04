"use client";

import { useUserChannelEvent } from "@/shared/hooks/useUserChannelEvent";
import type { ClientExport } from "@/shared/types/client-export";

export type ClientExportFinished = Pick<ClientExport, "id"> & { status: "ready" | "failed" };

export function useClientExportFinished(onFinished: (event: ClientExportFinished) => void): void {
  useUserChannelEvent(".clients.export.finished", onFinished);
}

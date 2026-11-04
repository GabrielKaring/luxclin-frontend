"use client";

import { useUserChannelEvent } from "@/shared/hooks/useUserChannelEvent";
import type { ClientImportStatus } from "../lib/clientImport";

export interface ClientImportUpdate {
  id: string;
  status: ClientImportStatus;
  processed: number;
  total: number;
}

export function useClientImportUpdated(onUpdate: (event: ClientImportUpdate) => void): void {
  useUserChannelEvent(".clients.import.updated", onUpdate);
}

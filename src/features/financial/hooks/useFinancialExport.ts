"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { ApiErrorBody } from "@/shared/api";
import { saveBlob } from "@/shared/lib/download";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Você não tem permissão para exportar o relatório financeiro.",
};

const FALLBACK = "Não foi possível exportar o relatório. Tente novamente.";

interface ExportRequest {
  period: string;
  professionalId?: string;
}

function exportErrorMessage(body: ApiErrorBody): string {
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, FALLBACK);

  return MESSAGES[body.code ?? ""] ?? FALLBACK;
}

function filenameFrom(disposition: string | null, period: string): string {
  const match = disposition?.match(/filename(\*)?=(?:UTF-8'')?"?([^";]+)"?/i);
  const name = match?.[2]?.trim();

  if (!name) return `relatorio-financeiro-${period}.csv`;

  if (!match?.[1]) return name;

  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function useFinancialExport() {
  return useMutation<void, Error, ExportRequest>({
    mutationFn: async ({ period, professionalId }: ExportRequest) => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/financial/export?${params}`);

      if (response.status === TOO_MANY_REQUESTS) {
        throw new Error(waitMessage(retryAfterOrDefault(response)));
      }

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
        throw new Error(exportErrorMessage(body));
      }

      saveBlob(
        await response.blob(),
        filenameFrom(response.headers.get("Content-Disposition"), period),
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

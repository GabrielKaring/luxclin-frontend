"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { ApiErrorBody } from "@/shared/api";
import { filenameFromDisposition, saveBlob } from "@/shared/lib/download";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Você não tem permissão para exportar o relatório financeiro.",
};

const FALLBACK = "Não foi possível exportar o relatório. Tente novamente.";

export type ExportFormat = "csv" | "pdf";

interface ExportRequest {
  period: string;
  professionalId?: string;
  format?: ExportFormat;
}

function exportErrorMessage(body: ApiErrorBody): string {
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, FALLBACK);

  return MESSAGES[body.code ?? ""] ?? FALLBACK;
}

export function useFinancialExport() {
  return useMutation<void, Error, ExportRequest>({
    mutationFn: async ({ period, professionalId, format = "csv" }: ExportRequest) => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);
      if (format === "pdf") params.set("format", format);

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
        filenameFromDisposition(
          response.headers.get("Content-Disposition"),
          `relatorio-financeiro-${period}.${format}`,
        ),
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

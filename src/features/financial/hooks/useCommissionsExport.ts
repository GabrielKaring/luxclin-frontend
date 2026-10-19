"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { ApiErrorBody } from "@/shared/api";
import { filenameFromDisposition, saveBlob } from "@/shared/lib/download";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Você não tem permissão para exportar o extrato de comissões.",
};

const FALLBACK = "Não foi possível exportar o extrato. Tente novamente.";

interface CommissionsExportRequest {
  period: string;
  professionalId?: string;
}

function exportErrorMessage(body: ApiErrorBody): string {
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, FALLBACK);

  return MESSAGES[body.code ?? ""] ?? FALLBACK;
}

export function useCommissionsExport() {
  return useMutation<void, Error, CommissionsExportRequest>({
    mutationFn: async ({ period, professionalId }: CommissionsExportRequest) => {
      const params = new URLSearchParams({ period });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/commissions/export?${params}`);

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
          `extrato-comissoes-${period}.pdf`,
        ),
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

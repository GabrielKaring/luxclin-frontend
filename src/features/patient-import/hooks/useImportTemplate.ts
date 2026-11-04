"use client";

import { useMutation } from "@tanstack/react-query";
import { api, NetworkError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { filenameFromDisposition, saveBlob } from "@/shared/lib/download";
import { httpLoadError } from "@/shared/lib/http-error";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

const TEMPLATE_FALLBACK = "Não foi possível baixar o modelo. Tente novamente.";

export function useImportTemplate() {
  const showError = useMutationErrorToast();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      const response = await api("/api/proxy/api/v1/clients/import/template").catch(
        (cause: unknown) => {
          if (cause instanceof NetworkError) throw cause;
          throw new Error(TEMPLATE_FALLBACK);
        },
      );

      if (!response.ok) {
        throw await httpLoadError(response, (body) => {
          if (response.status === TOO_MANY_REQUESTS) return waitMessage(retryAfterOrDefault(response));
          if (body.code === "FORBIDDEN") return "Você não tem permissão para importar pacientes.";

          return TEMPLATE_FALLBACK;
        });
      }

      saveBlob(
        await response.blob(),
        filenameFromDisposition(
          response.headers.get("Content-Disposition"),
          "modelo-importacao-pacientes.csv",
        ),
      );
    },
    onError: showError,
  });
}

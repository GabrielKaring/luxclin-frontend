"use client";

import { useMutation } from "@tanstack/react-query";
import { api, NetworkError } from "@/shared/api";
import type { ApiErrorBody } from "@/shared/api";
import { useActionErrorToast } from "@/shared/hooks/useActionErrorToast";
import { filenameFromDisposition, saveBlob } from "@/shared/lib/download";
import {
  errorAccessStatus,
  errorCode,
  HttpLoadError,
  httpLoadError,
} from "@/shared/lib/http-error";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

const FALLBACK_FILENAME = "prontuario.pdf";

const FALLBACK_MESSAGE = "Não foi possível exportar o prontuário. Tente novamente.";

const KNOWN_ERRORS: Record<number, { code: string; message: string }> = {
  403: {
    code: "FORBIDDEN",
    message: "Você não tem permissão para exportar o prontuário.",
  },
  404: {
    code: "NOT_FOUND",
    message: "Paciente não encontrado ou fora dos pacientes que você atendeu.",
  },
};

function exportErrorMessage(response: Response, body: ApiErrorBody): string {
  if (response.status === TOO_MANY_REQUESTS) return waitMessage(retryAfterOrDefault(response));

  const known = KNOWN_ERRORS[response.status];

  return known && body.code === known.code ? known.message : FALLBACK_MESSAGE;
}

export function useMedicalRecordExport() {
  const showError = useActionErrorToast();

  return useMutation<void, Error, string>({
    mutationFn: async (clientId: string) => {
      const response = await api(`/api/proxy/api/v1/clients/${clientId}/medical-record.pdf`);

      if (!response.ok) {
        throw await httpLoadError(response, (body) => exportErrorMessage(response, body));
      }

      saveBlob(
        await response.blob(),
        filenameFromDisposition(response.headers.get("Content-Disposition"), FALLBACK_FILENAME),
      );
    },
    onError: (error: Error) =>
      showError(
        errorCode(error),
        error instanceof HttpLoadError || error instanceof NetworkError
          ? error.message
          : FALLBACK_MESSAGE,
        errorAccessStatus(error),
      ),
  });
}

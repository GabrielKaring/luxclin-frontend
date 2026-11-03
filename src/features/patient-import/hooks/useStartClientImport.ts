"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, parseApiError, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { accessDenialCode } from "@/shared/lib/billing/access-denial";
import { errorCode, httpLoadError } from "@/shared/lib/http-error";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";
import type { ClientImport } from "../lib/clientImport";

const START_FALLBACK = "Não foi possível enviar o arquivo. Tente novamente.";

function startErrorMessage(response: Response, body: ApiErrorBody): string {
  if (response.status === TOO_MANY_REQUESTS) return waitMessage(retryAfterOrDefault(response));

  switch (body.code) {
    case "VALIDATION_ERROR":
      return parseFieldErrors(body).file ?? parseApiError(body, START_FALLBACK);
    case "RESOURCE_CONFLICT":
      return parseApiError(body, "Já existe uma importação de pacientes em andamento nesta clínica.");
    case "FORBIDDEN":
      return "Você não tem permissão para importar pacientes.";
    default:
      return START_FALLBACK;
  }
}

export function isClinicAccessDenial(error: unknown): boolean {
  return accessDenialCode(errorCode(error)) !== undefined;
}

export function useStartClientImport() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClientImport, Error, File>({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append("file", file);

      const response = await api("/api/proxy/api/v1/clients/imports", {
        method: "POST",
        body: form,
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => startErrorMessage(response, body));
      }

      const body = (await response.json()) as { data: ClientImport };
      return body.data;
    },
    onSuccess: async (accepted) => {
      await queryClient.cancelQueries({ queryKey: ["client-imports", "latest"], exact: true });
      queryClient.setQueryData(["client-imports", "latest"], accepted);
      queryClient.setQueryData(["client-imports", accepted.id], accepted);
    },
    onError: (error) => {
      if (isClinicAccessDenial(error)) showError(error);
    },
  });
}

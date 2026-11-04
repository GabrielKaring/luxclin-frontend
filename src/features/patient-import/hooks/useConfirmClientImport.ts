"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import type { ClientImport } from "../lib/clientImport";
import { importActionError } from "../lib/importActionError";
import { storeAcceptedClientImport } from "./useClientImport";
import { isClinicAccessDenial } from "./useStartClientImport";

export function useConfirmClientImport() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClientImport, Error, string>({
    mutationFn: async (id) => {
      const response = await api(`/api/proxy/api/v1/clients/imports/${id}/confirm`, {
        method: "POST",
      });
      if (!response.ok) {
        throw await importActionError(
          response,
          "Não foi possível importar os pacientes. Tente novamente.",
        );
      }

      const body = (await response.json()) as { data: ClientImport };
      return body.data;
    },
    onSuccess: (accepted) => storeAcceptedClientImport(queryClient, accepted),
    onError: (error) => {
      if (isClinicAccessDenial(error)) showError(error);
    },
  });
}

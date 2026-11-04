"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import type { ClientImport, ImportGender } from "../lib/clientImport";
import { importActionError, isResourceConflict } from "../lib/importActionError";
import type { ImportMapping } from "../lib/importMapping";
import { refreshClientImport, storeAcceptedClientImport } from "./useClientImport";
import { isClinicAccessDenial } from "./useStartClientImport";

export interface ReanalyzeClientImport {
  id: string;
  mapping: ImportMapping;
  defaultGender: ImportGender | null;
}

export function useReanalyzeClientImport() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClientImport, Error, ReanalyzeClientImport>({
    mutationFn: async ({ id, mapping, defaultGender }) => {
      const response = await api(`/api/proxy/api/v1/clients/imports/${id}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          defaultGender ? { mapping, default_gender: defaultGender } : { mapping },
        ),
      });
      if (!response.ok) {
        throw await importActionError(
          response,
          "Não foi possível refazer a análise. Tente novamente.",
        );
      }

      const body = (await response.json()) as { data: ClientImport };
      return body.data;
    },
    onSuccess: async (accepted) => {
      await storeAcceptedClientImport(queryClient, accepted);
      queryClient.removeQueries({ queryKey: ["client-imports", accepted.id, "rows"] });
    },
    onError: async (error, { id }) => {
      if (isClinicAccessDenial(error)) showError(error);
      if (isResourceConflict(error)) await refreshClientImport(queryClient, id);
    },
  });
}

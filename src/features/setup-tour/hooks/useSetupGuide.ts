"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { normalizeSetupGuide, type SetupGuide } from "../lib/setupGuide";

export function useSetupGuide(enabled: boolean) {
  return useQuery<SetupGuide>({
    queryKey: ["clinic-setup-guide"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clinic/setup-guide");
      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar o progresso da clínica.");
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeSetupGuide(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

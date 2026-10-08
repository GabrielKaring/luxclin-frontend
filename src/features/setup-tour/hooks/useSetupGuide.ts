"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import { normalizeSetupGuide, type SetupGuide } from "../lib/setupGuide";

export function useSetupGuide() {
  return useQuery<SetupGuide>({
    queryKey: ["clinic-setup-guide"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clinic/setup-guide");
      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Não foi possível carregar o progresso da clínica.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: unknown };

      return normalizeSetupGuide(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

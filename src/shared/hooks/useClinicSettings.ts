"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { CLINIC_SETTINGS_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { ClinicSettings } from "@/shared/types/clinic";

interface ClinicSettingsResponse {
  data: ClinicSettings;
}

export function useClinicSettings() {
  return useQuery<ClinicSettings>({
    queryKey: [CLINIC_SETTINGS_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clinic/settings");
      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Erro ao carregar as configurações da clínica.",
          parseRetryAfterSeconds(response),
        );
      }
      const { data }: ClinicSettingsResponse = await response.json();
      return data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

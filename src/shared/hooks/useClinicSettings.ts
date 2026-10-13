"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { CLINIC_SETTINGS_KEY } from "@/shared/lib/queryKeys";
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
        throw await httpLoadError(response, "Erro ao carregar as configurações da clínica.");
      }
      const { data }: ClinicSettingsResponse = await response.json();
      return data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

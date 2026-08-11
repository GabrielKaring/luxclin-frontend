"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AGENDA_KEY, AVAILABILITY_KEY, CLINIC_SETTINGS_KEY } from "@/shared/lib/queryKeys";
import type { ClinicSettings, ClinicSettingsPayload } from "@/shared/types/clinic";

export class ClinicSettingsUpdateError extends Error {
  constructor(
    message: string,
    readonly body: unknown,
    readonly status: number,
  ) {
    super(message);
    this.name = "ClinicSettingsUpdateError";
  }
}

interface ClinicSettingsResponse {
  data: ClinicSettings;
}

export function useUpdateClinicSettings() {
  const queryClient = useQueryClient();

  return useMutation<ClinicSettings, ClinicSettingsUpdateError, ClinicSettingsPayload>({
    mutationFn: async (payload) => {
      const response = await api("/api/proxy/api/v1/clinic/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new ClinicSettingsUpdateError(
          "Erro ao salvar as configurações da clínica.",
          body,
          response.status,
        );
      }
      const { data: settings }: ClinicSettingsResponse = await response.json();
      return settings;
    },
    onSuccess: (result) => {
      const settings: ClinicSettings = { ...result };
      delete settings.flagged_for_review;
      queryClient.setQueryData([CLINIC_SETTINGS_KEY], settings);
      // A janela de funcionamento muda o que a agenda e os horários disponíveis
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
    },
  });
}

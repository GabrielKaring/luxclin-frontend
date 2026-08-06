"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AGENDA_KEY, AVAILABILITY_KEY } from "@/shared/lib/queryKeys";
import { toPayloadDays } from "../lib/businessHours";
import type { ClinicSettings } from "../types";
import type { ClinicSettingsSchema } from "../schemas";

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

  return useMutation<ClinicSettings, ClinicSettingsUpdateError, ClinicSettingsSchema>({
    mutationFn: async (data) => {
      const response = await api("/api/proxy/api/v1/clinic/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timezone: data.timezone,
          business_hours: toPayloadDays(data.business_hours),
        }),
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
      queryClient.setQueryData(["clinic-settings"], {
        id: result.id,
        timezone: result.timezone,
        business_hours: result.business_hours,
      } satisfies ClinicSettings);
      // A janela de funcionamento muda o que a agenda e os horários disponíveis
      // podem oferecer; invalidar as duas faz a grade refletir sem reload.
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
    },
  });
}

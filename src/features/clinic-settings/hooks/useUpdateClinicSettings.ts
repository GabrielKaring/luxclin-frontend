"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AGENDA_KEY, AVAILABILITY_KEY } from "@/shared/lib/queryKeys";
import type { ClinicSettings } from "../types";
import type { ClinicSettingsSchema } from "../schemas";

/**
 * Erro de mutation que preserva o corpo bruto da resposta.
 *
 * O `useUsers` reduz falhas a `Error(string)` porque só precisa de toast; aqui o
 * formulário precisa do `details` do 422 intacto para mapear cada mensagem no
 * campo correspondente (CA 03), então o corpo é carregado junto do erro em vez
 * de ser achatado.
 */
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
        body: JSON.stringify(data),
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
    onSuccess: (settings) => {
      queryClient.setQueryData(["clinic-settings"], settings);
      // A janela de funcionamento muda o que a agenda e os horários disponíveis
      // podem oferecer; invalidar as duas cumpre o CA 02 (grade reflete sem reload).
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
    },
  });
}

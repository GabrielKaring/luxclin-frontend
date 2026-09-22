"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { ClientAlert } from "@/shared/types/client-alert";

export function useClientAlerts(patientId: string) {
  return useQuery<ClientAlert[]>({
    queryKey: ["client-alerts", patientId],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${patientId}/alerts`);
      if (!response.ok) throw new Error("Erro ao carregar os alertas do paciente.");

      const payload = (await response.json()) as { data: ClientAlert[] };

      return payload.data;
    },
  });
}

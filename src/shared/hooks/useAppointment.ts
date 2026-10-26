"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { Appointment } from "@/shared/types/appointment";

export function useAppointment(id: string, { enabled }: { enabled: boolean }) {
  return useQuery<Appointment>({
    queryKey: ["appointments", "detail", id],
    enabled: enabled && Boolean(id),
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/appointments/${encodeURIComponent(id)}`);
      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar o agendamento.");
      }

      const body = (await response.json()) as { data: ApiAppointment };
      return normalizeAppointment(body.data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

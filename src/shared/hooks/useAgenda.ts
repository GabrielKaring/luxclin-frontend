"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { AGENDA_KEY } from "@/shared/lib/queryKeys";
import type { Appointment } from "@/shared/types/appointment";

export function useAgenda(
  date: string,
  professionalId?: string,
  staleTime?: number,
  to?: string,
  {
    enabled = true,
    refetchInterval,
    refetchOnWindowFocus,
  }: {
    enabled?: boolean;
    refetchInterval?: number;
    refetchOnWindowFocus?: boolean | "always";
  } = {},
) {
  return useQuery<Appointment[]>({
    queryKey: [AGENDA_KEY, date, to ?? date, professionalId || "all"],
    enabled,
    refetchInterval,
    ...(refetchOnWindowFocus !== undefined && { refetchOnWindowFocus }),
    queryFn: async () => {
      const params = new URLSearchParams({ date });
      if (to && to !== date) params.set("to", to);
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar a agenda.");
      }

      const body = (await response.json()) as { data: ApiAppointment[] };
      return body.data.map(normalizeAppointment);
    },
    ...(staleTime !== undefined && { staleTime }),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

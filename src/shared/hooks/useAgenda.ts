"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AgendaLoadError } from "@/shared/lib/appointments/errors";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { AGENDA_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { Appointment } from "@/shared/types/appointment";

export function useAgenda(
  date: string,
  professionalId?: string,
  staleTime?: number,
  to?: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery<Appointment[]>({
    queryKey: [AGENDA_KEY, date, to ?? date, professionalId || "all"],
    enabled,
    queryFn: async () => {
      const params = new URLSearchParams({ date });
      if (to && to !== date) params.set("to", to);
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) {
        throw new AgendaLoadError(
          response.status,
          "Erro ao carregar a agenda.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as { data: ApiAppointment[] };
      return body.data.map(normalizeAppointment);
    },
    ...(staleTime !== undefined && { staleTime }),
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AgendaLoadError, isForbidden } from "@/shared/lib/appointments/errors";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { AGENDA_KEY } from "@/shared/lib/queryKeys";
import type { Appointment } from "@/shared/types/appointment";

export function useAgenda(date: string, professionalId?: string, staleTime?: number) {
  return useQuery<Appointment[]>({
    queryKey: [AGENDA_KEY, date, professionalId || "all"],
    queryFn: async () => {
      const params = new URLSearchParams({ date });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) throw new AgendaLoadError(response.status, "Erro ao carregar a agenda.");

      const body = (await response.json()) as { data: ApiAppointment[] };
      return body.data.map(normalizeAppointment);
    },
    ...(staleTime !== undefined && { staleTime }),
    retry: (count, error) => !isForbidden(error) && count < 1,
  });
}

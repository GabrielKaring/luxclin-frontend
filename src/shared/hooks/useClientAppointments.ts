"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { CLIENT_APPOINTMENTS_KEY } from "@/shared/lib/queryKeys";
import type { ClientAppointmentStatus, PaginatedClientAppointments } from "@/shared/types/client";

interface ClientAppointmentsOptions {
  page?: number;
  status?: ClientAppointmentStatus;
}

export function useClientAppointments(id: string, options: ClientAppointmentsOptions = {}) {
  const { page = 1, status } = options;
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);

  return useQuery<PaginatedClientAppointments>({
    queryKey: [CLIENT_APPOINTMENTS_KEY, id, status ?? null, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${id}/appointments?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar agendamentos.");
      return response.json();
    },
    enabled: Boolean(id),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === id && previousQuery?.queryKey[2] === (status ?? null)
        ? previous
        : undefined,
  });
}

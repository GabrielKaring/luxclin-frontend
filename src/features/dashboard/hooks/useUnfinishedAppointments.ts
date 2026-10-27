"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { Appointment } from "@/shared/types/appointment";

export interface UnfinishedAppointments {
  appointments: Appointment[];
  total: number;
}

interface UnfinishedBody {
  data: ApiAppointment[];
  meta?: { total?: unknown };
}

export function useUnfinishedAppointments({ enabled }: Readonly<{ enabled: boolean }>) {
  return useQuery<UnfinishedAppointments>({
    queryKey: ["appointments", "unfinished"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/appointments/unfinished");
      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar os atendimentos não finalizados.");
      }

      const body = (await response.json()) as UnfinishedBody;
      const appointments = body.data.map(normalizeAppointment);
      const total = body.meta?.total;

      return {
        appointments,
        total: typeof total === "number" ? Math.max(total, appointments.length) : appointments.length,
      };
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

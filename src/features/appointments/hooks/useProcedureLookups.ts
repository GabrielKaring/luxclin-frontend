"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { AVAILABILITY_KEY } from "@/shared/lib/queryKeys";
import type { ProfessionalOption } from "@/shared/api/lookups";
import type { Room } from "@/shared/types/room";

/** Profissionais que executam o procedimento selecionado. */
export function useProcedureProfessionals(procedureId?: string) {
  return useQuery<ProfessionalOption[]>({
    queryKey: ["procedures", procedureId, "professionals"],
    enabled: !!procedureId,
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/procedures/${procedureId}/professionals`);
      if (!response.ok) throw new Error("Erro ao carregar os profissionais do procedimento.");
      const body = (await response.json()) as { data: ProfessionalOption[] };
      return body.data;
    },
  });
}

/** Salas compatíveis com o procedimento selecionado (derivadas do equipamento exigido). */
export function useProcedureRooms(procedureId?: string) {
  return useQuery<Room[]>({
    queryKey: ["procedures", procedureId, "rooms"],
    enabled: !!procedureId,
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/procedures/${procedureId}/rooms`);
      if (!response.ok) throw new Error("Erro ao carregar as salas compatíveis.");
      const body = (await response.json()) as { data: Room[] };
      return body.data;
    },
  });
}

/** Slots livres do dia para o par profissional+procedimento (ISO 8601). */
export function useAvailability(procedureId?: string, professionalId?: string, date?: string) {
  return useQuery<string[]>({
    queryKey: [AVAILABILITY_KEY, procedureId, professionalId, date],
    enabled: !!procedureId && !!professionalId && !!date,
    queryFn: async () => {
      const params = new URLSearchParams({
        procedure_id: procedureId as string,
        professional_id: professionalId as string,
        date: date as string,
      });
      const response = await api(`/api/proxy/api/v1/appointments/availability?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar os horários disponíveis.");
      const body = (await response.json()) as { data: string[] };
      return body.data;
    },
  });
}

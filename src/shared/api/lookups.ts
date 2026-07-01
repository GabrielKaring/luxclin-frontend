"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { Patient } from "@/shared/types/patient";
import type { PaginatedProcedures, Procedure } from "@/shared/types/procedure";
import type { PaginatedRooms, Room } from "@/shared/types/room";

/**
 * Hooks de consulta de dados de referência compartilhados entre features
 * (pacientes, profissionais, procedimentos, salas). Vivem em `shared/` para
 * que qualquer feature (ex.: agendamentos) os consuma sem violar o FSD com
 * imports cross-feature. As query keys coincidem com as das features donas,
 * de modo que o cache do TanStack Query é reaproveitado.
 */

export interface ProfessionalOption {
  id: string;
  name: string;
}

export function usePatientOptions() {
  return useQuery<Patient[]>({
    queryKey: ["patients"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/patients");
      if (!response.ok) throw new Error("Erro ao carregar pacientes.");
      return response.json();
    },
  });
}

export function useProfessionalOptions() {
  return useQuery<ProfessionalOption[]>({
    queryKey: ["professionals"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/professionals");
      if (!response.ok) throw new Error("Erro ao carregar profissionais.");
      return response.json();
    },
  });
}

export function useProcedureOptions() {
  return useQuery<Procedure[]>({
    queryKey: ["procedures", undefined, 1],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/procedures?page=1");
      if (!response.ok) throw new Error("Erro ao carregar procedimentos.");
      const body = (await response.json()) as PaginatedProcedures;
      return body.data;
    },
  });
}

export function useRoomOptions() {
  return useQuery<Room[]>({
    queryKey: ["rooms", "all"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/rooms?per_page=100");
      if (!response.ok) throw new Error("Erro ao carregar salas.");
      const body = (await response.json()) as PaginatedRooms;
      return body.data;
    },
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { Client, PaginatedClients } from "@/shared/types/client";
import type { PaginatedProcedures, Procedure } from "@/shared/types/procedure";
import type { Professional } from "@/shared/types/professional";
import type { PaginatedRooms, Room } from "@/shared/types/room";

export interface LookupOption {
  id: string;
  name: string;
}

export type ProfessionalOption = Professional;

export function useClientOptions() {
  return useQuery<Client[]>({
    queryKey: ["clients", "options"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clients?active=true");
      if (!response.ok) throw new Error("Erro ao carregar pacientes.");
      const body = (await response.json()) as PaginatedClients;
      return body.data;
    },
  });
}

export function useProfessionalOptions({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<ProfessionalOption[]>({
    queryKey: ["professionals"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/professionals");
      if (!response.ok) throw new HttpLoadError(response.status, "Erro ao carregar profissionais.");
      const body = (await response.json()) as { data: ProfessionalOption[] };
      return body.data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

export function useEquipmentOptions({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<LookupOption[]>({
    queryKey: ["equipment", "lookup"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/equipment/lookup");
      if (!response.ok) throw new Error("Erro ao carregar equipamentos.");
      const body = (await response.json()) as { data: LookupOption[] };
      return body.data;
    },
  });
}

export function useProcedureOptions() {
  return useQuery<Procedure[]>({
    queryKey: ["procedures", "options"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/procedures?page=1");
      if (!response.ok) throw new Error("Erro ao carregar procedimentos.");
      const body = (await response.json()) as PaginatedProcedures;
      return body.data;
    },
  });
}

export function useRoomOptions({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<Room[]>({
    queryKey: ["rooms", "all"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/rooms?per_page=100");
      if (!response.ok) throw new Error("Erro ao carregar salas.");
      const body = (await response.json()) as PaginatedRooms;
      return body.data;
    },
  });
}

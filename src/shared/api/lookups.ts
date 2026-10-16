"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { ClientListItem, PaginationMeta } from "@/shared/types/client";
import type { Procedure } from "@/shared/types/procedure";
import type { Professional } from "@/shared/types/professional";
import type { Room } from "@/shared/types/room";

export interface LookupOption {
  id: string;
  name: string;
}

export type ProfessionalOption = Professional;

export interface OptionsPageParams {
  search: string;
  page: number;
  perPage: number;
}

export interface OptionsPage<T> {
  data: T[];
  meta: PaginationMeta;
}

interface OptionsPageQuery {
  queryKey: readonly [string, "options", string, number, number, ...string[]];
  url: string;
  errorMessage: string;
  enabled: boolean;
}

function pageSearchParams({ search, page, perPage }: OptionsPageParams): URLSearchParams {
  const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
  if (search) params.set("search", search);
  return params;
}

function useOptionsPage<T>({ queryKey, url, errorMessage, enabled }: OptionsPageQuery) {
  return useQuery<OptionsPage<T>>({
    queryKey,
    enabled,
    queryFn: async () => {
      const response = await api(url);
      if (!response.ok) throw await httpLoadError(response, errorMessage);
      return (await response.json()) as OptionsPage<T>;
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === queryKey[2] ? previous : undefined,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

export function useClientOptions(params: OptionsPageParams, { enabled = true }: { enabled?: boolean } = {}) {
  return useOptionsPage<ClientListItem>({
    queryKey: ["clients", "options", params.search, params.page, params.perPage],
    url: `/api/proxy/api/v1/clients?active=true&${pageSearchParams(params)}`,
    errorMessage: "Erro ao carregar pacientes.",
    enabled,
  });
}

export function useProfessionalOptions({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<ProfessionalOption[]>({
    queryKey: ["professionals"],
    enabled,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/professionals");
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar profissionais.");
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

export function useProcedureOptions(params: OptionsPageParams, { enabled = true }: { enabled?: boolean } = {}) {
  return useOptionsPage<Procedure>({
    queryKey: ["procedures", "options", params.search, params.page, params.perPage],
    url: `/api/proxy/api/v1/procedures?active=true&${pageSearchParams(params)}`,
    errorMessage: "Erro ao carregar procedimentos.",
    enabled,
  });
}

export function useRoomOptions(
  params: OptionsPageParams,
  { active, enabled = true }: { active?: boolean; enabled?: boolean } = {},
) {
  return useOptionsPage<Room>({
    queryKey: ["rooms", "options", params.search, params.page, params.perPage, active ? "active" : "all"],
    url: `/api/proxy/api/v1/rooms?${active ? "active=true&" : ""}${pageSearchParams(params)}`,
    errorMessage: "Erro ao carregar salas.",
    enabled,
  });
}

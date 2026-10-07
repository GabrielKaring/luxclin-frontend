"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { User } from "@/shared/types/user";

export type MeResponse = { data: User };

export function useMe() {
  return useQuery<MeResponse>({
    queryKey: ["me"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/me");
      if (!response.ok) throw new Error("Erro ao carregar perfil.");
      return response.json();
    },
    staleTime: 5 * 60 * 1000,
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";

interface Professional {
  id: string;
  name: string;
}

export function useProfessionals() {
  return useQuery<Professional[]>({
    queryKey: ["professionals"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/professionals");
      if (!response.ok) throw new Error("Erro ao carregar profissionais.");
      const body = (await response.json()) as { data: Professional[] };
      return body.data;
    },
  });
}

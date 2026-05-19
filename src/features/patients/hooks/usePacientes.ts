"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { Patient } from "@/shared/types/patient";

export function usePacientes() {
  return useQuery<Patient[]>({
    queryKey: ["patients"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/patients");
      if (!response.ok) throw new Error("Erro ao carregar pacientes.");
      return response.json();
    },
  });
}

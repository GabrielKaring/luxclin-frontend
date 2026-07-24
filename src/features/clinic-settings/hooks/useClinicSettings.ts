"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { ClinicSettings } from "../types";

interface ClinicSettingsResponse {
  data: ClinicSettings;
}

export function useClinicSettings() {
  return useQuery<ClinicSettings>({
    queryKey: ["clinic-settings"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clinic/settings");
      if (!response.ok) throw new Error("Erro ao carregar as configurações da clínica.");
      const { data }: ClinicSettingsResponse = await response.json();
      return data;
    },
  });
}

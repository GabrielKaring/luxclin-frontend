"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { EquipmentOccupancyToday } from "@/shared/types/equipment";

export function useEquipmentOccupancy() {
  return useQuery<EquipmentOccupancyToday>({
    queryKey: ["equipment", "occupancy"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/equipment/occupancy");
      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar a ocupação dos equipamentos.");
      }

      const payload = (await response.json()) as { data: EquipmentOccupancyToday };

      return payload.data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

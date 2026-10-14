"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { EquipmentOccupancyToday } from "@/shared/types/equipment";

export function useEquipmentOccupancy() {
  return useQuery<EquipmentOccupancyToday>({
    queryKey: ["equipment", "occupancy"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/equipment/occupancy");
      if (!response.ok) throw new Error("Erro ao carregar a ocupação dos equipamentos.");

      const payload = (await response.json()) as { data: EquipmentOccupancyToday };

      return payload.data;
    },
  });
}

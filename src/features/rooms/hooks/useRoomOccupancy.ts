"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { RoomOccupancyToday } from "@/shared/types/room";

export function useRoomOccupancy() {
  return useQuery<RoomOccupancyToday>({
    queryKey: ["rooms", "occupancy"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/rooms/occupancy");
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar a ocupação das salas.");

      const payload = (await response.json()) as { data: RoomOccupancyToday };

      return payload.data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

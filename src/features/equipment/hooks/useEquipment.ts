"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { PaginatedEquipment } from "@/shared/types/equipment";
import type { PaginatedRooms } from "@/shared/types/room";
import type { CreateEquipmentSchema, UpdateEquipmentSchema } from "../schemas";

export function useEquipment(search?: string, page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedEquipment>({
    queryKey: ["equipment", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/equipment?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar equipamentos.");
      return response.json();
    },
  });
}

export function useRoomOptions() {
  return useQuery<PaginatedRooms>({
    queryKey: ["rooms", "options"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/rooms?per_page=100");
      if (!response.ok) throw new Error("Erro ao carregar salas.");
      return response.json();
    },
  });
}

export function useCreateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateEquipmentSchema) => {
      const payload = {
        ...data,
        model: data.model || null,
        serial_number: data.serial_number || null,
        room_id: data.room_id || null,
      };
      const response = await api("/api/proxy/api/v1/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao criar equipamento."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipamento criado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEquipmentSchema }) => {
      const payload = {
        ...data,
        model: data.model || null,
        serial_number: data.serial_number || null,
        room_id: data.room_id || null,
      };
      const response = await api(`/api/proxy/api/v1/equipment/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao atualizar equipamento."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipamento atualizado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeactivateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/equipment/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao inativar equipamento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipamento inativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

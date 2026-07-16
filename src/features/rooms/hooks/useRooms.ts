"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { PaginatedRooms } from "@/shared/types/room";
import type { CreateRoomSchema, UpdateRoomSchema } from "../schemas";

export function useRooms(search?: string, page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedRooms>({
    queryKey: ["rooms", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/rooms?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar salas.");
      return response.json();
    },
  });
}

export function useAllRooms() {
  return useQuery<PaginatedRooms>({
    queryKey: ["rooms", "all"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/rooms?per_page=100");
      if (!response.ok) throw new Error("Erro ao carregar salas.");
      return response.json();
    },
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateRoomSchema) => {
      const response = await api("/api/proxy/api/v1/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao criar sala."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala criada com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateRoomSchema }) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao atualizar sala."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala atualizada com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeactivateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao inativar sala."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala inativada com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

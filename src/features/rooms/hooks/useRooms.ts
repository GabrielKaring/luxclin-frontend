"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { PaginatedRooms } from "@/shared/types/room";
import type { CreateRoomSchema, UpdateRoomSchema } from "../schemas";

export function useRooms(search = "", page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedRooms>({
    queryKey: ["rooms", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/rooms?${params}`);
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar salas.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search ? previous : undefined,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (data: CreateRoomSchema) => {
      const response = await api("/api/proxy/api/v1/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao criar sala."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala criada com sucesso.");
    },
    onError: showError,
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateRoomSchema }) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao atualizar sala."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala atualizada com sucesso.");
    },
    onError: showError,
  });
}

export function useDeactivateRoom() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}/deactivate`, {
        method: "POST",
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao inativar sala."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala inativada com sucesso.");
    },
    onError: showError,
  });
}

export function useActivateRoom() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}/activate`, {
        method: "POST",
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao reativar sala."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      toast.success("Sala reativada com sucesso.");
    },
    onError: showError,
  });
}

export function useDeleteRoom() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/rooms/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao excluir sala."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Sala excluída com sucesso.");
    },
    onError: showError,
  });
}

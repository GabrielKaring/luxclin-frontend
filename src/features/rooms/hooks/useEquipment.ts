"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { PaginatedEquipment } from "@/shared/types/equipment";
import type { CreateEquipmentSchema, UpdateEquipmentSchema } from "../schemas";

export function useEquipment(search = "", page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedEquipment>({
    queryKey: ["equipment", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/equipment?${params}`);
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar equipamentos.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search ? previous : undefined,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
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
      const response = await api(`/api/proxy/api/v1/equipment/${id}/deactivate`, {
        method: "POST",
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

export function useActivateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/equipment/${id}/activate`, {
        method: "POST",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao reativar equipamento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipamento reativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/equipment/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao excluir equipamento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success("Equipamento excluído com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

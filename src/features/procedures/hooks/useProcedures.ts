"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { PaginatedProcedures } from "@/shared/types/procedure";
import type { ProcedureSchema } from "../schemas";

function toPayload(data: ProcedureSchema) {
  return { ...data, description: data.description || null };
}

export function useProcedures(search = "", page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedProcedures>({
    queryKey: ["procedures", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/procedures?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar procedimentos.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search ? previous : undefined,
  });
}

export function useCreateProcedure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ProcedureSchema) => {
      const response = await api("/api/proxy/api/v1/procedures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(data)),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao criar procedimento."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Procedimento criado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateProcedure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ProcedureSchema }) => {
      const response = await api(`/api/proxy/api/v1/procedures/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(data)),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao salvar procedimento."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Procedimento salvo com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeactivateProcedure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/procedures/${id}/deactivate`, {
        method: "POST",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao inativar procedimento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Procedimento inativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useActivateProcedure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/procedures/${id}/activate`, {
        method: "POST",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao reativar procedimento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Procedimento reativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteProcedure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/procedures/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao excluir procedimento."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Procedimento excluído com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { api, parseApiError, parseFieldErrors } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { PaginatedProcedures } from "@/shared/types/procedure";
import type { ProcedureSchema } from "../schemas";

const PROCEDURE_SERVER_FIELDS = ["category"] as const;

type ProcedureServerField = (typeof PROCEDURE_SERVER_FIELDS)[number];

class ProcedureSaveError extends Error {
  constructor(
    message: string,
    readonly fields: Partial<Record<ProcedureServerField, string>>,
    readonly notify: boolean,
  ) {
    super(message);
  }
}

function isServerField(field: string): field is ProcedureServerField {
  return (PROCEDURE_SERVER_FIELDS as readonly string[]).includes(field);
}

async function saveError(response: Response, fallback: string): Promise<ProcedureSaveError> {
  const body = await response.json().catch(() => ({}));
  const details = response.status === 422 ? parseFieldErrors(body) : {};
  const fields: Partial<Record<ProcedureServerField, string>> = {};
  const unplaced: string[] = [];

  for (const [field, message] of Object.entries(details)) {
    if (isServerField(field)) fields[field] = message;
    else unplaced.push(message);
  }

  const placed = Object.keys(fields).length > 0;
  const message = unplaced[0] ?? parseApiError(body, fallback);

  return new ProcedureSaveError(message, fields, !placed || unplaced.length > 0);
}

export function showProcedureFieldErrors(
  error: unknown,
  setError: UseFormSetError<ProcedureSchema>,
) {
  if (!(error instanceof ProcedureSaveError)) return;
  for (const field of PROCEDURE_SERVER_FIELDS) {
    const message = error.fields[field];
    if (message) setError(field, { message });
  }
}

function notifySaveError(err: Error) {
  if (!(err instanceof ProcedureSaveError) || err.notify) toast.error(err.message);
}

function invalidateProceduresAndTeam(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ["procedures"] });
  queryClient.invalidateQueries({ queryKey: ["professionals"] });
}

function toPayload(data: ProcedureSchema) {
  return {
    ...data,
    description: data.description || null,
    category: data.category || null,
  };
}

export function useProcedures(search = "", page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedProcedures>({
    queryKey: ["procedures", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/procedures?${params}`);
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar procedimentos.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search ? previous : undefined,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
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
      if (!response.ok) throw await saveError(response, "Erro ao criar procedimento.");
      return response.json();
    },
    onSuccess: () => {
      invalidateProceduresAndTeam(queryClient);
      toast.success("Procedimento criado com sucesso.");
    },
    onError: notifySaveError,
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
      if (!response.ok) throw await saveError(response, "Erro ao salvar procedimento.");
      return response.json();
    },
    onSuccess: () => {
      invalidateProceduresAndTeam(queryClient);
      toast.success("Procedimento salvo com sucesso.");
    },
    onError: notifySaveError,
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
      invalidateProceduresAndTeam(queryClient);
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
      invalidateProceduresAndTeam(queryClient);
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
      invalidateProceduresAndTeam(queryClient);
      toast.success("Procedimento excluído com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

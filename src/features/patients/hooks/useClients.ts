"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { onlyDigits } from "@/shared/lib/cpf";
import type {
  Client,
  PaginatedClients,
  PaginatedClientAppointments,
} from "@/shared/types/client";
import type { ClientSchema } from "../schemas";
import { ClientNotFoundError } from "../lib/errors";

function toPayload(data: ClientSchema) {
  return {
    full_name: data.full_name,
    cpf: onlyDigits(data.cpf),
    birth_date: data.birth_date,
    phone: data.phone,
    email: data.email || null,
    gender: data.gender,
    notes: data.notes || null,
    guardian_name: data.guardian_name || null,
    guardian_cpf: data.guardian_cpf ? onlyDigits(data.guardian_cpf) : null,
  };
}

async function extractError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  if (body?.code === "RESOURCE_CONFLICT") {
    return body.message ?? "Já existe um paciente com este CPF.";
  }
  return parseApiError(body, fallback);
}

export function useClients(search: string, active: boolean | null, page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);
  if (active !== null) params.set("active", String(active));

  return useQuery<PaginatedClients>({
    queryKey: ["clients", search, active, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar pacientes.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search && previousQuery?.queryKey[2] === active
        ? previous
        : undefined,
  });
}

const clientRetry = (failureCount: number, error: Error) =>
  !(error instanceof ClientNotFoundError) && failureCount < 1;

export function useClient(id: string) {
  return useQuery<{ data: Client }>({
    queryKey: ["client", id],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${id}`);
      if (response.status === 404) throw new ClientNotFoundError();
      if (!response.ok) throw new Error("Erro ao carregar paciente.");
      return response.json();
    },
    enabled: Boolean(id),
    retry: clientRetry,
  });
}

export function useClientAppointments(id: string, page = 1) {
  return useQuery<PaginatedClientAppointments>({
    queryKey: ["client-appointments", id, page],
    queryFn: async () => {
      const response = await api(
        `/api/proxy/api/v1/clients/${id}/appointments?page=${page}`,
      );
      if (!response.ok) throw new Error("Erro ao carregar agendamentos.");
      return response.json();
    },
    enabled: Boolean(id),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === id ? previous : undefined,
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ClientSchema) => {
      const response = await api("/api/proxy/api/v1/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(data)),
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao cadastrar paciente."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Paciente cadastrado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateClient(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ClientSchema) => {
      const response = await api(`/api/proxy/api/v1/clients/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(data)),
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao salvar alterações."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["client", id] });
      toast.success("Alterações salvas com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeactivateClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/clients/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao inativar paciente."));
      }
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["client", id] });
      toast.success("Paciente inativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, errorBody, parseApiError } from "@/shared/api";
import { onlyDigits } from "@/shared/lib/cpf";
import { CONFLICT } from "@/shared/lib/http-status";
import { CLIENT_KEY } from "@/shared/lib/queryKeys";
import type { Client, PaginatedClients } from "@/shared/types/client";
import type { ClientSchema } from "../schemas";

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
    is_vip: data.is_vip,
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
      queryClient.invalidateQueries({ queryKey: [CLIENT_KEY, id] });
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
      queryClient.invalidateQueries({ queryKey: [CLIENT_KEY, id] });
      toast.success("Paciente inativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

const DELETE_CLIENT_FALLBACK = "Não foi possível excluir o paciente.";

async function deleteClientError(response: Response): Promise<Error> {
  if (response.status === CONFLICT) {
    return new Error(parseApiError(await errorBody(response), DELETE_CLIENT_FALLBACK));
  }

  return new Error(DELETE_CLIENT_FALLBACK);
}

export function useDeleteClient() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<void, Error, Client>({
    mutationFn: async (client) => {
      const response = await api(`/api/proxy/api/v1/clients/${client.id}/account`, {
        method: "DELETE",
      }).catch(() => {
        throw new Error(DELETE_CLIENT_FALLBACK);
      });
      if (!response.ok) throw await deleteClientError(response);
    },
    onSuccess: (_data, client) => {
      toast.success(`${client.full_name} foi excluído(a).`);
      router.push("/patients");
      queryClient.removeQueries({ queryKey: [CLIENT_KEY, client.id] });
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (err) => toast.error(err.message),
  });
}

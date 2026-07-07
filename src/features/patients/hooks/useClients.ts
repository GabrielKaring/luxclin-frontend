"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { onlyDigits } from "@/shared/lib/cpf";
import type {
  Client,
  ClientAppointment,
  PaginatedClients,
  PaginatedClientAppointments,
} from "@/shared/types/client";
import type { ClientSchema } from "../schemas";

/** Converte os dados do formulário no payload aceito pela API. */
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

/** Extrai a mensagem de erro padronizada da API ({ message } / 409 / 422). */
async function extractError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  if (body?.code === "RESOURCE_CONFLICT") {
    return body.message ?? "Já existe um cliente com este CPF.";
  }
  if (body?.code === "VALIDATION_ERROR" && body.details) {
    const first = Object.values(body.details)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return body?.message ?? fallback;
}

export function useClients(search: string, active: boolean | null, page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);
  if (active !== null) params.set("active", String(active));

  return useQuery<PaginatedClients>({
    queryKey: ["clients", search, active, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar clientes.");
      return response.json();
    },
  });
}

export function useClient(id: string) {
  return useQuery<{ data: Client }>({
    queryKey: ["client", id],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${id}`);
      if (!response.ok) throw new Error("Erro ao carregar cliente.");
      return response.json();
    },
    enabled: Boolean(id),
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
  });
}

/**
 * RN04 – prontuário: todos os procedimentos concluídos, em ordem cronológica.
 * O endpoint é paginado (15/página), então percorremos todas as páginas
 * filtrando por status no backend para não perder atendimentos antigos.
 */
export function useClientCompletedAppointments(id: string) {
  return useQuery<ClientAppointment[]>({
    queryKey: ["client-appointments", id, "completed"],
    queryFn: async () => {
      const collected: ClientAppointment[] = [];
      let page = 1;
      let lastPage = 1;

      do {
        const response = await api(
          `/api/proxy/api/v1/clients/${id}/appointments?status=completed&page=${page}`,
        );
        if (!response.ok) throw new Error("Erro ao carregar prontuário.");
        const body: PaginatedClientAppointments = await response.json();
        collected.push(...body.data);
        lastPage = body.meta.last_page;
        page += 1;
      } while (page <= lastPage);

      return collected;
    },
    enabled: Boolean(id),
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
        throw new Error(await extractError(response, "Erro ao cadastrar cliente."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Cliente cadastrado com sucesso.");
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
        throw new Error(await extractError(response, "Erro ao inativar cliente."));
      }
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["client", id] });
      toast.success("Cliente inativado com sucesso.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

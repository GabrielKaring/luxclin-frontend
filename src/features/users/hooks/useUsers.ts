"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, parseApiError } from "@/shared/api";
import type { User } from "@/shared/types/user";
import type { CreateUserSchema, UpdateUserSchema } from "../schemas";

interface PaginatedUsers {
  data: User[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export function useUsers(search?: string, page = 1) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  return useQuery<PaginatedUsers>({
    queryKey: ["users", search, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/users?${params}`);
      if (!response.ok) throw new Error("Erro ao carregar usuários.");
      return response.json();
    },
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === search ? previous : undefined,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateUserSchema) => {
      const response = await api("/api/proxy/api/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao criar usuário."));
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateUserSchema;
    }) => {
      const response = await api(`/api/proxy/api/v1/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao atualizar usuário."));
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
}

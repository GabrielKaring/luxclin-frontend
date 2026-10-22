"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import {
  api,
  fieldSaveError,
  notifyFieldSaveError,
  parseApiError,
  showFieldSaveErrors,
} from "@/shared/api";
import { useAdjustPermissionsAction } from "@/shared/hooks/useAdjustPermissionsAction";
import { professionalProfilePayload } from "@/shared/lib/professional-profile";
import type { User } from "@/shared/types/user";
import { attendsPatients } from "../lib/roles";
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

const INVITE_SERVER_FIELDS = ["role", "job_title", "council_registration", "procedure_ids"] as const;

export function showInviteFieldErrors(
  error: unknown,
  setError: UseFormSetError<CreateUserSchema>,
) {
  showFieldSaveErrors(error, INVITE_SERVER_FIELDS, setError);
}

function invitePayload(data: CreateUserSchema) {
  const invite = { name: data.name, email: data.email, role: data.role };
  if (!attendsPatients(data.role, data.is_professional)) return invite;

  const profile = professionalProfilePayload(data);
  if (data.role === "owner") return { ...invite, is_professional: true, ...profile };

  return { ...invite, ...profile };
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  const adjustPermissions = useAdjustPermissionsAction();

  return useMutation({
    mutationFn: async (data: CreateUserSchema) => {
      const response = await api("/api/proxy/api/v1/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invitePayload(data)),
      });
      if (!response.ok) {
        throw await fieldSaveError(response, INVITE_SERVER_FIELDS, {
          fallback: "Erro ao criar usuário.",
        });
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["professionals"] });
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
      toast.success("Convite enviado com sucesso.", { action: adjustPermissions });
    },
    onError: notifyFieldSaveError,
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

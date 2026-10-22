"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, fieldSaveError, notifyFieldSaveError, showFieldSaveErrors } from "@/shared/api";
import { useAdjustPermissionsAction } from "@/shared/hooks/useAdjustPermissionsAction";
import { professionalProfilePayload } from "@/shared/lib/professional-profile";
import type { User } from "@/shared/types/user";
import { createsProfile } from "../lib/roles";
import type { CreateUserSchema, RoleProfileValues, UpdateUserSchema } from "../schemas";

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

const USER_SERVER_FIELDS = ["role", "job_title", "council_registration", "procedure_ids"] as const;

type UserServerField = (typeof USER_SERVER_FIELDS)[number];

export function showUserFieldErrors(
  error: unknown,
  setError: (field: UserServerField, error: { message: string }) => void,
) {
  showFieldSaveErrors(error, USER_SERVER_FIELDS, setError);
}

function withCreatedProfile<T extends object>(
  body: T,
  data: RoleProfileValues,
  hasProfile: boolean,
) {
  if (!createsProfile(data.role, data.is_professional, hasProfile)) return body;

  const profile = professionalProfilePayload(data);
  if (data.role === "owner") return { ...body, is_professional: true, ...profile };

  return { ...body, ...profile };
}

function invitePayload(data: CreateUserSchema) {
  return withCreatedProfile({ name: data.name, email: data.email, role: data.role }, data, false);
}

type UserUpdateBase = Pick<UpdateUserSchema, "name" | "role" | "is_active">;

export function updateUserPayload(data: UpdateUserSchema, hasProfile: boolean) {
  const body: UserUpdateBase = { name: data.name, role: data.role, is_active: data.is_active };
  return withCreatedProfile(body, data, hasProfile);
}

export type UserUpdateBody = ReturnType<typeof updateUserPayload>;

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
        throw await fieldSaveError(response, USER_SERVER_FIELDS, {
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
    mutationFn: async ({ id, data }: { id: string; data: UserUpdateBody }) => {
      const response = await api(`/api/proxy/api/v1/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw await fieldSaveError(response, USER_SERVER_FIELDS, {
          fallback: "Erro ao atualizar usuário.",
        });
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["professionals"] });
      queryClient.invalidateQueries({ queryKey: ["procedures"] });
    },
  });
}

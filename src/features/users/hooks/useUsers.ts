"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  api,
  errorBody,
  fieldSaveError,
  NetworkError,
  parseApiError,
  showFieldSaveErrors,
  type ApiErrorBody,
} from "@/shared/api";
import { useAdjustPermissionsAction } from "@/shared/hooks/useAdjustPermissionsAction";
import { useFieldSaveErrorToast } from "@/shared/hooks/useFieldSaveErrorToast";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { errorMeta, HttpLoadError, httpLoadError } from "@/shared/lib/http-error";
import {
  CONFLICT,
  FORBIDDEN,
  TOO_MANY_REQUESTS,
  UNPROCESSABLE_ENTITY,
} from "@/shared/lib/http-status";
import {
  invalidateTeamAndProcedures,
  professionalProfilePayload,
} from "@/shared/lib/professional-profile";
import { retryAfterOrDefault } from "@/shared/lib/throttle";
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
  const notifyFieldSaveError = useFieldSaveErrorToast();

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
      invalidateTeamAndProcedures(queryClient);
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
      invalidateTeamAndProcedures(queryClient);
    },
  });
}

class UserActionError extends HttpLoadError {
  constructor(message: string, status: number, body: ApiErrorBody = {}) {
    super(
      status,
      message,
      undefined,
      typeof body.code === "string" ? body.code : undefined,
      errorMeta(body),
    );
    this.name = "UserActionError";
  }
}

function waitMinutes(totalSeconds: number): string {
  const minutes = Math.ceil(totalSeconds / 60);

  return `${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
}

const RESEND_INVITE_FALLBACK = "Não foi possível reenviar o convite.";

const DELETE_USER_FALLBACK = "Não foi possível excluir o usuário.";

async function requestOrFail(input: string, init: RequestInit, fallback: string) {
  return api(input, init).catch((cause: unknown) => {
    if (cause instanceof NetworkError) throw cause;
    throw new UserActionError(fallback, 0);
  });
}

async function resendInviteError(response: Response): Promise<UserActionError> {
  const { status } = response;

  if (status === TOO_MANY_REQUESTS) {
    const wait = waitMinutes(retryAfterOrDefault(response));
    return new UserActionError(`Muitos reenvios para este usuário. Tente de novo em ${wait}.`, status);
  }

  const body = await errorBody(response);

  if (status === CONFLICT || status === UNPROCESSABLE_ENTITY) {
    return new UserActionError(parseApiError(body, RESEND_INVITE_FALLBACK), status, body);
  }

  return new UserActionError(RESEND_INVITE_FALLBACK, status, body);
}

export function useResendUserInvite() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<void, Error, User>({
    mutationFn: async (user) => {
      const response = await requestOrFail(
        `/api/proxy/api/v1/users/${user.id}/resend-invite`,
        { method: "POST" },
        RESEND_INVITE_FALLBACK,
      );
      if (!response.ok) throw await resendInviteError(response);
    },
    onSuccess: (_data, user) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(`Convite reenviado para ${user.name}. O link anterior deixou de valer.`);
    },
    onError: (err) => {
      if (err instanceof UserActionError && err.status === CONFLICT) {
        queryClient.invalidateQueries({ queryKey: ["users"] });
      }
      showError(err);
    },
  });
}

async function deleteUserError(response: Response): Promise<HttpLoadError> {
  const explained = response.status === CONFLICT || response.status === FORBIDDEN;

  return httpLoadError(response, (body) =>
    explained ? parseApiError(body, DELETE_USER_FALLBACK) : DELETE_USER_FALLBACK,
  );
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<void, Error, User>({
    mutationFn: async (user) => {
      const response = await requestOrFail(
        `/api/proxy/api/v1/users/${user.id}`,
        { method: "DELETE" },
        DELETE_USER_FALLBACK,
      );
      if (!response.ok) throw await deleteUserError(response);
    },
    onSuccess: (_data, user) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      invalidateTeamAndProcedures(queryClient);
      toast.success(`${user.name} foi excluído(a).`);
    },
    onError: showError,
  });
}

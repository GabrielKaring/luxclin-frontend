"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  api,
  errorBody,
  NetworkError,
  parseApiError,
  parseFieldErrors,
  type ApiErrorBody,
} from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { errorMeta, HttpLoadError, httpLoadError } from "@/shared/lib/http-error";
import type { ClinicPrivacyRequest, ClinicPrivacyRequestList } from "@/shared/types/privacyRequest";
import { downloadJson } from "../lib/downloadJson";
import type { RegisterPrivacyRequestSchema } from "../schemas";

export const REGISTER_PRIVACY_REQUEST_FIELDS = ["type", "channel", "notes"] as const;

const REGISTER_FAILED = "Não foi possível registrar a solicitação.";

export class RegisterPrivacyRequestError extends HttpLoadError {
  constructor(
    status: number,
    message: string,
    readonly fields: Record<string, string>,
    body: ApiErrorBody = {},
  ) {
    super(
      status,
      message,
      undefined,
      typeof body.code === "string" ? body.code : undefined,
      errorMeta(body),
    );
    this.name = "RegisterPrivacyRequestError";
  }
}

function executeError(response: Response, fallback: string): Promise<HttpLoadError> {
  return httpLoadError(response, (body) => {
    if (body.code === "RESOURCE_CONFLICT") {
      return body.message ?? fallback;
    }
    return parseApiError(body, fallback);
  });
}

export function usePrivacyRequests(clientId: string) {
  return useQuery<ClinicPrivacyRequestList>({
    queryKey: ["privacy-requests", clientId],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/clients/${clientId}`);
      if (!response.ok) throw new Error("Erro ao carregar solicitações de privacidade.");
      return response.json();
    },
    enabled: Boolean(clientId),
  });
}

async function registerPrivacyRequest(
  clientId: string,
  { type, channel, notes }: RegisterPrivacyRequestSchema,
): Promise<ClinicPrivacyRequest> {
  const response = await api(`/api/proxy/api/v1/privacy/requests/clients/${clientId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, channel, notes: notes || null }),
  });
  if (!response.ok) {
    const body = await errorBody(response);
    if (body.code === "RESOURCE_CONFLICT") {
      throw new RegisterPrivacyRequestError(
        response.status,
        body.message || REGISTER_FAILED,
        {},
        body,
      );
    }
    if (response.status !== 422) {
      throw new RegisterPrivacyRequestError(response.status, REGISTER_FAILED, {}, body);
    }
    const fields = parseFieldErrors(body);
    throw new RegisterPrivacyRequestError(
      response.status,
      parseApiError(body, REGISTER_FAILED),
      Object.fromEntries(
        REGISTER_PRIVACY_REQUEST_FIELDS.filter((field) => fields[field]).map((field) => [
          field,
          fields[field],
        ]),
      ),
      body,
    );
  }

  const payload = (await response.json()) as { data: ClinicPrivacyRequest };

  return payload.data;
}

function unexpectedRegisterFailure(error: unknown): RegisterPrivacyRequestError {
  const message = error instanceof NetworkError ? error.message : REGISTER_FAILED;

  const failure = new RegisterPrivacyRequestError(0, message, {});
  failure.cause = error;

  return failure;
}

export function useRegisterPrivacyRequest(clientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClinicPrivacyRequest, RegisterPrivacyRequestError, RegisterPrivacyRequestSchema>({
    mutationFn: (input) =>
      registerPrivacyRequest(clientId, input).catch((error: unknown) => {
        throw error instanceof RegisterPrivacyRequestError
          ? error
          : unexpectedRegisterFailure(error);
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Solicitação registrada.");
    },
    onError: (err) => {
      if (Object.keys(err.fields).length === 0) showError(err);
    },
  });
}

export function useExecuteExport(clientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/export`, {
        method: "POST",
      });
      if (!response.ok) {
        throw await executeError(response, "Erro ao executar a exportação.");
      }
      const body = (await response.json()) as { data?: unknown };
      if (body.data === undefined) {
        throw new Error("Erro ao executar a exportação.");
      }
      return body.data;
    },
    onSuccess: (data, requestId) => {
      downloadJson(data, `prontuarios-lgpd-${requestId}.json`);
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Exportação concluída. O download foi iniciado.");
    },
    onError: showError,
  });
}

export function useExecuteAnonymize(clientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/anonymize`, {
        method: "POST",
      });
      if (!response.ok) {
        throw await executeError(response, "Erro ao executar a anonimização.");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Anonimização concluída.");
    },
    onError: showError,
  });
}

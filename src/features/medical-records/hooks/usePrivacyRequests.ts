"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, errorBody, parseApiError, parseFieldErrors } from "@/shared/api";
import type { ClinicPrivacyRequest, ClinicPrivacyRequestList } from "@/shared/types/privacyRequest";
import { downloadJson } from "../lib/downloadJson";
import type { RegisterPrivacyRequestSchema } from "../schemas";

export const REGISTER_PRIVACY_REQUEST_FIELDS = ["type", "channel", "notes"] as const;

const REGISTER_FAILED = "Não foi possível registrar a solicitação.";

export class RegisterPrivacyRequestError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string>,
  ) {
    super(message);
    this.name = "RegisterPrivacyRequestError";
  }
}

async function extractError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  if (body?.code === "RESOURCE_CONFLICT") {
    return body.message ?? fallback;
  }
  return parseApiError(body, fallback);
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
      throw new RegisterPrivacyRequestError(body.message || REGISTER_FAILED, {});
    }
    if (response.status !== 422) {
      throw new RegisterPrivacyRequestError(REGISTER_FAILED, {});
    }
    const fields = parseFieldErrors(body);
    throw new RegisterPrivacyRequestError(
      parseApiError(body, REGISTER_FAILED),
      Object.fromEntries(
        REGISTER_PRIVACY_REQUEST_FIELDS.filter((field) => fields[field]).map((field) => [
          field,
          fields[field],
        ]),
      ),
    );
  }

  const payload = (await response.json()) as { data: ClinicPrivacyRequest };

  return payload.data;
}

export function useRegisterPrivacyRequest(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation<ClinicPrivacyRequest, RegisterPrivacyRequestError, RegisterPrivacyRequestSchema>({
    mutationFn: (input) =>
      registerPrivacyRequest(clientId, input).catch((error: unknown) => {
        throw error instanceof RegisterPrivacyRequestError
          ? error
          : new RegisterPrivacyRequestError(REGISTER_FAILED, {});
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Solicitação registrada.");
    },
    onError: (err) => {
      if (Object.keys(err.fields).length === 0) toast.error(err.message);
    },
  });
}

export function useExecuteExport(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/export`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao executar a exportação."));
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
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useExecuteAnonymize(clientId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const response = await api(`/api/proxy/api/v1/privacy/requests/${requestId}/anonymize`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await extractError(response, "Erro ao executar a anonimização."));
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["privacy-requests", clientId] });
      toast.success("Anonimização concluída.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

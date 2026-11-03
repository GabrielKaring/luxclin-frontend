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
import type { ClientAlert, ClientAlertType } from "@/shared/types/client-alert";

const ALERTS_KEY = "client-alerts";

export const ALERT_FIELDS = ["type", "description"] as const;

function alertsPath(patientId: string, id?: string) {
  const base = `/api/proxy/api/v1/clients/${patientId}/alerts`;

  return id ? `${base}/${id}` : base;
}

export class ClientAlertError extends HttpLoadError {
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
    this.name = "ClientAlertError";
  }
}

export function useClientAlerts(patientId: string) {
  return useQuery<ClientAlert[]>({
    queryKey: [ALERTS_KEY, patientId],
    queryFn: async () => {
      const response = await api(alertsPath(patientId));
      if (!response.ok) throw new Error("Erro ao carregar os alertas do paciente.");

      const payload = (await response.json()) as { data: ClientAlert[] };

      return payload.data;
    },
  });
}

interface SaveAlertInput {
  id?: string;
  type: ClientAlertType;
  description: string;
}

const SAVE_FAILED = "Não foi possível salvar o alerta.";

async function saveAlert(
  patientId: string,
  { id, type, description }: SaveAlertInput,
): Promise<ClientAlert> {
  const response = await api(alertsPath(patientId, id), {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, description }),
  });
  if (!response.ok) {
    const error = await errorBody(response);
    const fields = response.status === 422 ? parseFieldErrors(error) : {};
    throw new ClientAlertError(
      response.status,
      parseApiError(error, SAVE_FAILED),
      Object.fromEntries(
        ALERT_FIELDS.filter((field) => fields[field]).map((field) => [field, fields[field]]),
      ),
      error,
    );
  }

  const payload = (await response.json()) as { data: ClientAlert };

  return payload.data;
}

function unexpectedSaveFailure(error: unknown): ClientAlertError {
  const failure = new ClientAlertError(
    0,
    error instanceof NetworkError ? error.message : SAVE_FAILED,
    {},
  );
  failure.cause = error;

  return failure;
}

export function useSaveClientAlert(patientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClientAlert, ClientAlertError, SaveAlertInput>({
    mutationFn: (input) =>
      saveAlert(patientId, input).catch((error: unknown) => {
        throw error instanceof ClientAlertError ? error : unexpectedSaveFailure(error);
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [ALERTS_KEY, patientId] });
      toast.success(id ? "Alerta atualizado." : "Alerta adicionado.");
    },
    onError: (err) => {
      if (Object.keys(err.fields).length === 0) showError(err);
    },
  });
}

export function useDeleteClientAlert(patientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const response = await api(alertsPath(patientId, id), { method: "DELETE" });
      if (!response.ok) {
        throw await httpLoadError(response, (body) =>
          parseApiError(body, "Não foi possível remover o alerta."),
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ALERTS_KEY, patientId] });
      toast.success("Alerta removido.");
    },
    onError: showError,
  });
}

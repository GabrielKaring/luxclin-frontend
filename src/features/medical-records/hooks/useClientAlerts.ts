"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError, parseFieldErrors } from "@/shared/api";
import type { ClientAlert, ClientAlertType } from "@/shared/types/client-alert";

const ALERTS_KEY = "client-alerts";

export const ALERT_FIELDS = ["type", "description"] as const;

function alertsPath(patientId: string, id?: string) {
  const base = `/api/proxy/api/v1/clients/${patientId}/alerts`;

  return id ? `${base}/${id}` : base;
}

export class ClientAlertError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string>,
  ) {
    super(message);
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
    const error = await response.json().catch(() => ({}));
    const fields = response.status === 422 ? parseFieldErrors(error) : {};
    throw new ClientAlertError(
      parseApiError(error, SAVE_FAILED),
      Object.fromEntries(
        ALERT_FIELDS.filter((field) => fields[field]).map((field) => [field, fields[field]]),
      ),
    );
  }

  const payload = (await response.json()) as { data: ClientAlert };

  return payload.data;
}

export function useSaveClientAlert(patientId: string) {
  const queryClient = useQueryClient();

  return useMutation<ClientAlert, ClientAlertError, SaveAlertInput>({
    mutationFn: (input) =>
      saveAlert(patientId, input).catch((error: unknown) => {
        throw error instanceof ClientAlertError ? error : new ClientAlertError(SAVE_FAILED, {});
      }),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [ALERTS_KEY, patientId] });
      toast.success(id ? "Alerta atualizado." : "Alerta adicionado.");
    },
    onError: (err) => {
      if (Object.keys(err.fields).length === 0) toast.error(err.message);
    },
  });
}

export function useDeleteClientAlert(patientId: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const response = await api(alertsPath(patientId, id), { method: "DELETE" });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Não foi possível remover o alerta."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ALERTS_KEY, patientId] });
      toast.success("Alerta removido.");
    },
    onError: (err) => toast.error(err.message),
  });
}

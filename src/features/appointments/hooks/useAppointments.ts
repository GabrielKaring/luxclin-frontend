"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { AGENDA_KEY, CLIENT_APPOINTMENTS_KEY, CLIENT_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import {
  AppointmentConflictError,
  type ConflictResource,
} from "@/shared/lib/appointments/errors";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import type { CreateAppointmentSchema, UpdateAppointmentSchema } from "../schemas";

async function parseError(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
    conflict?: ConflictResource;
    suggestions?: string[];
  };

  if (response.status === 409 && body.conflict) {
    throw new AppointmentConflictError(
      body.conflict,
      parseApiError(body, "Conflito de recurso."),
      body.suggestions ?? [],
    );
  }
  throw new Error(parseApiError(body));
}

export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateAppointmentSchema) => {
      const response = await api("/api/proxy/api/v1/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) return parseError(response);

      const body = (await response.json()) as { data: ApiAppointment };
      return normalizeAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Agendamento criado com sucesso!");
    },
    onError: (error: Error) => {
      if (!(error instanceof AppointmentConflictError)) toast.error(error.message);
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: UpdateAppointmentSchema & { id: string }) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) return parseError(response);

      const body = (await response.json()) as { data: ApiAppointment };
      return normalizeAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Agendamento atualizado com sucesso!");
    },
    onError: (error: Error) => {
      if (!(error instanceof AppointmentConflictError)) toast.error(error.message);
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) return parseError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Agendamento cancelado.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useCheckInAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/check-in`, {
        method: "PATCH",
      });
      if (!response.ok) return parseError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Atendimento iniciado.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useConfirmAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/confirm`, {
        method: "PATCH",
      });
      if (!response.ok) return parseError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Presença confirmada.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useMarkNoShow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/no-show`, {
        method: "PATCH",
      });
      if (!response.ok) return parseError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Falta registrada.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

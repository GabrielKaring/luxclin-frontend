"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import {
  AGENDA_KEY,
  AVAILABILITY_KEY,
  CLIENT_APPOINTMENTS_KEY,
  CLIENT_SUMMARY_KEY,
} from "@/shared/lib/queryKeys";
import {
  AppointmentConflictError,
  throwAppointmentError,
} from "@/shared/lib/appointments/errors";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import type { CreateAppointmentSchema, UpdateAppointmentSchema } from "../schemas";

export function useCreateAppointment() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (data: CreateAppointmentSchema) => {
      const response = await api("/api/proxy/api/v1/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) return throwAppointmentError(response);

      const body = (await response.json()) as { data: ApiAppointment };
      return normalizeAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
      toast.success("Agendamento criado com sucesso!");
    },
    onError: (error: Error) => {
      if (error instanceof AppointmentConflictError) {
        queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
        return;
      }
      showError(error);
    },
  });
}

export function useUpdateAppointment() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: UpdateAppointmentSchema & { id: string }) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) return throwAppointmentError(response);

      const body = (await response.json()) as { data: ApiAppointment };
      return normalizeAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
      toast.success("Agendamento atualizado com sucesso!");
    },
    onError: (error: Error) => {
      if (error instanceof AppointmentConflictError) {
        queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
        return;
      }
      showError(error);
    },
  });
}

export function useCancelAppointment() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) return throwAppointmentError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
      toast.success("Agendamento cancelado.");
    },
    onError: showError,
  });
}

export function useConfirmAppointment() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/confirm`, {
        method: "PATCH",
      });
      if (!response.ok) return throwAppointmentError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Presença confirmada.");
    },
    onError: showError,
  });
}

export function useMarkNoShow() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/no-show`, {
        method: "PATCH",
      });
      if (!response.ok) return throwAppointmentError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
      toast.success("Falta registrada.");
    },
    onError: showError,
  });
}

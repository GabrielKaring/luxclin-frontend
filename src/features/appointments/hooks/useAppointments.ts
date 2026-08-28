"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { AGENDA_KEY } from "@/shared/lib/queryKeys";
import type { Appointment } from "@/shared/types/appointment";
import { type ApiAppointment, normalizeAppointment } from "../lib/normalize";
import { shiftDate, slotDate, todayDate } from "../lib/datetime";
import { needsReview } from "../lib/eligibility";
import {
  AgendaLoadError,
  AppointmentConflictError,
  isForbidden,
  type ConflictResource,
} from "../lib/errors";
import type { CreateAppointmentSchema, UpdateAppointmentSchema } from "../schemas";

export function useAgenda(date: string, professionalId?: string) {
  return useQuery<Appointment[]>({
    queryKey: [AGENDA_KEY, date, professionalId ?? "all"],
    queryFn: async () => {
      const params = new URLSearchParams({ date });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) throw new AgendaLoadError(response.status, "Erro ao carregar a agenda.");

      const body = (await response.json()) as { data: ApiAppointment[] };
      return body.data.map(normalizeAppointment);
    },
    retry: (count, error) => !isForbidden(error) && count < 1,
  });
}

const REVIEW_WINDOW_DAYS = 28;

export interface AppointmentsInReview {
  count: number;
  firstDate?: string;
}

export function useAppointmentsInReview(
  professionalId?: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery<AppointmentsInReview>({
    queryKey: [AGENDA_KEY, "in-review", professionalId ?? "all"],
    enabled,
    queryFn: async () => {
      const from = todayDate();
      const params = new URLSearchParams({ date: from, to: shiftDate(from, REVIEW_WINDOW_DAYS) });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) {
        throw new AgendaLoadError(response.status, "Erro ao carregar os agendamentos em revisão.");
      }

      const body = (await response.json()) as { data: ApiAppointment[] };
      const inReview = body.data
        .map(normalizeAppointment)
        .filter(needsReview)
        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

      const first = inReview[0];
      return { count: inReview.length, firstDate: first && slotDate(first.scheduled_at) };
    },
    retry: (count, error) => !isForbidden(error) && count < 1,
  });
}

async function parseError(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
    conflict?: ConflictResource;
    suggestions?: string[];
  };

  // A detecção de conflito não depende da mensagem: usa o `conflict` do corpo.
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
      toast.success("Agendamento criado com sucesso!");
    },
    // Conflitos (409) são tratados inline pelo formulário; demais erros viram toast.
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
      toast.success("Falta registrada.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

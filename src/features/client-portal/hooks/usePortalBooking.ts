"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, parseApiError, type ApiErrorBody } from "@/shared/api";
import { httpLoadError } from "@/shared/lib/http-error";
import {
  PORTAL_APPOINTMENTS_KEY,
  PORTAL_AVAILABILITY_KEY,
  PORTAL_PROCEDURES_KEY,
} from "@/shared/lib/queryKeys";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import type { PortalProcedure, PortalSlot } from "@/shared/types/portalBooking";
import { normalizePortalAppointment, type ApiPortalAppointment } from "../lib/appointments";
import { isPortalUnavailable, PORTAL_UNAVAILABLE_MESSAGE } from "../lib/unavailable";

export function usePortalProcedures() {
  return useQuery<PortalProcedure[]>({
    queryKey: [PORTAL_PROCEDURES_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/portal/procedures");

      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar os procedimentos.");
      }

      const body = (await response.json()) as { data: PortalProcedure[] };

      return body.data;
    },
  });
}

export function usePortalAvailability(procedureId: string | null, date: string | null) {
  return useQuery<PortalSlot[]>({
    queryKey: [PORTAL_AVAILABILITY_KEY, procedureId, date],
    enabled: Boolean(procedureId && date),
    queryFn: async () => {
      const params = new URLSearchParams({
        procedure_id: procedureId as string,
        date: date as string,
      });

      const response = await api(`/api/proxy/api/v1/portal/availability?${params}`);

      if (!response.ok) {
        throw await httpLoadError(response, "Não foi possível carregar os horários deste dia.");
      }

      const body = (await response.json()) as { data: PortalSlot[] };

      return body.data;
    },
  });
}

export class SlotError extends Error {
  readonly slotTaken: boolean;

  constructor(message: string, slotTaken: boolean) {
    super(message);
    this.name = "SlotError";
    this.slotTaken = slotTaken;
  }
}

export interface CreatePortalAppointmentInput {
  procedure_id: string;
  professional_id: string;
  starts_at: string;
}

const CREATE_FALLBACK = "Não foi possível concluir o agendamento. Tente novamente.";

function createErrorMessage(body: ApiErrorBody): string {
  if (isPortalUnavailable(body.code)) return PORTAL_UNAVAILABLE_MESSAGE;
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, CREATE_FALLBACK);

  return CREATE_FALLBACK;
}

export function isSlotTaken(body: ApiErrorBody): boolean {
  return body.code === "VALIDATION_ERROR" && !!body.details?.starts_at;
}

export function useCreatePortalAppointment() {
  const queryClient = useQueryClient();

  return useMutation<PortalAppointment, SlotError, CreatePortalAppointmentInput>({
    mutationFn: async (input) => {
      const response = await api("/api/proxy/api/v1/portal/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
        throw new SlotError(createErrorMessage(body), isSlotTaken(body));
      }

      const body = (await response.json()) as { data: ApiPortalAppointment };

      return normalizePortalAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PORTAL_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [PORTAL_AVAILABILITY_KEY] });
    },
    onError: (mutationError) => {
      if (mutationError.slotTaken) {
        queryClient.invalidateQueries({ queryKey: [PORTAL_AVAILABILITY_KEY] });
      }
    },
  });
}

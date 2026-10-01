"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { api, parseApiError, parseFieldErrors } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { AVAILABILITY_KEY } from "@/shared/lib/queryKeys";
import type { ProfessionalAbsence } from "@/shared/types/professional";
import { absencePayload, absenceStartDate } from "../lib/absences";
import type { AbsenceSchema } from "../schemas";

const FIELD_BY_SERVER_KEY = {
  starts_at: "start_date",
  ends_at: "end_date",
  reason: "reason",
} as const satisfies Record<string, keyof AbsenceSchema>;

type AbsenceField = (typeof FIELD_BY_SERVER_KEY)[keyof typeof FIELD_BY_SERVER_KEY];

export class AbsenceConflictError extends Error {
  constructor(
    message: string,
    readonly appointmentsCount: number,
    readonly startDate: string,
  ) {
    super(message);
  }
}

class AbsenceSaveError extends Error {
  constructor(
    message: string,
    readonly fields: Partial<Record<AbsenceField, string>>,
    readonly notify: boolean,
  ) {
    super(message);
  }
}

function absencesPath(professionalId: string, absenceId?: string): string {
  const base = `/api/proxy/api/v1/professionals/${professionalId}/absences`;
  return absenceId ? `${base}/${absenceId}` : base;
}

function absencesKey(professionalId: string) {
  return ["professionals", professionalId, "absences"] as const;
}

export function useProfessionalAbsences(professionalId: string) {
  return useQuery<ProfessionalAbsence[]>({
    queryKey: absencesKey(professionalId),
    queryFn: async () => {
      const response = await api(absencesPath(professionalId));
      if (!response.ok) throw new HttpLoadError(response.status, "Erro ao carregar as ausências.");
      const body = (await response.json()) as { data: ProfessionalAbsence[] };
      return body.data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

async function saveError(response: Response, startDate: string): Promise<Error> {
  const body = await response.json().catch(() => ({}));

  if (body?.code === "RESOURCE_CONFLICT" && body?.conflict === "appointments") {
    const count = Number(body.appointments_count) || 0;
    return new AbsenceConflictError(parseApiError(body), count, startDate);
  }

  const details = response.status === 422 ? parseFieldErrors(body) : {};
  const fields: Partial<Record<AbsenceField, string>> = {};
  const unplaced: string[] = [];

  for (const [key, message] of Object.entries(details)) {
    const field = FIELD_BY_SERVER_KEY[key as keyof typeof FIELD_BY_SERVER_KEY];
    if (field) fields[field] ??= message;
    else unplaced.push(message);
  }

  const placed = Object.keys(fields).length > 0;
  const message = unplaced[0] ?? parseApiError(body, "Erro ao salvar a ausência.");

  return new AbsenceSaveError(message, fields, !placed || unplaced.length > 0);
}

export function showAbsenceFieldErrors(error: unknown, setError: UseFormSetError<AbsenceSchema>) {
  if (!(error instanceof AbsenceSaveError)) return;
  for (const [field, message] of Object.entries(error.fields)) {
    setError(field as AbsenceField, { message });
  }
}

function notifySaveError(err: Error) {
  if (err instanceof AbsenceConflictError) return;
  if (!(err instanceof AbsenceSaveError) || err.notify) toast.error(err.message);
}

function invalidateAbsences(queryClient: QueryClient, professionalId: string) {
  queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });

  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["professionals"] }),
    queryClient.invalidateQueries({ queryKey: absencesKey(professionalId), refetchType: "all" }),
  ]);
}

export function useSaveAbsence(professionalId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ absenceId, data }: { absenceId?: string; data: AbsenceSchema }) => {
      const payload = absencePayload(data);
      const response = await api(absencesPath(professionalId, absenceId), {
        method: absenceId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw await saveError(response, absenceStartDate(payload));
    },
    onSuccess: (_, { absenceId }) => {
      toast.success(absenceId ? "Ausência atualizada." : "Ausência registrada.");
      return invalidateAbsences(queryClient, professionalId);
    },
    onError: notifySaveError,
  });
}

export function useDeleteAbsence(professionalId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (absenceId: string) => {
      const response = await api(absencesPath(professionalId, absenceId), { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(parseApiError(body, "Erro ao excluir a ausência."));
      }
    },
    onSuccess: () => {
      toast.success("Ausência excluída.");
      return invalidateAbsences(queryClient, professionalId);
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

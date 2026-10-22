"use client";

import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { api, errorBody, parseApiError, parseFieldErrors } from "@/shared/api";
import { useAdjustPermissionsAction } from "@/shared/hooks/useAdjustPermissionsAction";
import { codeMatches } from "@/shared/lib/http-error";
import { FORBIDDEN } from "@/shared/lib/http-status";
import { AGENDA_KEY, AVAILABILITY_KEY, CLINIC_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import type { Professional } from "@/shared/types/professional";
import type { ProfessionalSchema } from "../schemas";

const PROFESSIONAL_SERVER_FIELDS = [
  "name",
  "email",
  "job_title",
  "council_registration",
  "procedure_ids",
  "role",
] as const;

type ProfessionalServerField = (typeof PROFESSIONAL_SERVER_FIELDS)[number];

class ProfessionalSaveError extends Error {
  constructor(
    message: string,
    readonly fields: Partial<Record<ProfessionalServerField, string>>,
    readonly notify: boolean,
  ) {
    super(message);
  }
}

function serverField(key: string): ProfessionalServerField | null {
  const field = key.split(".")[0];
  return (PROFESSIONAL_SERVER_FIELDS as readonly string[]).includes(field)
    ? (field as ProfessionalServerField)
    : null;
}

interface SaveErrorMessages {
  fallback: string;
  forbidden?: string;
}

async function saveError(
  response: Response,
  { fallback, forbidden }: SaveErrorMessages,
): Promise<ProfessionalSaveError> {
  const body = await errorBody(response);
  if (forbidden && codeMatches(body.code, "FORBIDDEN", response.status, FORBIDDEN)) {
    return new ProfessionalSaveError(forbidden, {}, true);
  }

  const details = response.status === 422 ? parseFieldErrors(body) : {};
  const fields: Partial<Record<ProfessionalServerField, string>> = {};
  const unplaced: string[] = [];

  for (const [key, message] of Object.entries(details)) {
    const field = serverField(key);
    if (field) fields[field] ??= message;
    else unplaced.push(message);
  }

  const placed = Object.keys(fields).length > 0;
  const message = unplaced[0] ?? parseApiError(body, fallback);

  return new ProfessionalSaveError(message, fields, !placed || unplaced.length > 0);
}

export function showProfessionalFieldErrors(
  error: unknown,
  setError: UseFormSetError<ProfessionalSchema>,
) {
  if (!(error instanceof ProfessionalSaveError)) return;
  for (const field of PROFESSIONAL_SERVER_FIELDS) {
    const message = error.fields[field];
    if (message) setError(field, { message });
  }
}

function notifySaveError(err: Error) {
  if (!(err instanceof ProfessionalSaveError) || err.notify) toast.error(err.message);
}

function profilePayload(data: ProfessionalSchema) {
  return {
    name: data.name,
    job_title: data.job_title,
    council_registration: data.council_registration || null,
    procedure_ids: data.procedure_ids,
  };
}

function invalidateTeamAndProcedures(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ["professionals"] });
  queryClient.invalidateQueries({ queryKey: ["procedures"] });
}

async function readProfessional(response: Response): Promise<Professional> {
  const body = (await response.json()) as { data: Professional };
  return body.data;
}

export function useCreateProfessional() {
  const queryClient = useQueryClient();
  const adjustPermissions = useAdjustPermissionsAction();

  return useMutation({
    mutationFn: async (data: ProfessionalSchema) => {
      const response = await api("/api/proxy/api/v1/professionals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profilePayload(data), email: data.email, role: data.role }),
      });
      if (!response.ok) {
        throw await saveError(response, {
          fallback: "Erro ao cadastrar profissional.",
          forbidden: "Você não tem permissão para cadastrar com este papel.",
        });
      }
      return readProfessional(response);
    },
    onSuccess: (professional) => {
      invalidateTeamAndProcedures(queryClient);
      toast.success(`Convite enviado para ${professional.email}`, { action: adjustPermissions });
    },
    onError: notifySaveError,
  });
}

function flaggedMessage(flagged: number): string {
  if (flagged === 0) return "Profissional desativado.";

  return flagged === 1
    ? "Profissional desativado. 1 agendamento foi marcado para revisão."
    : `Profissional desativado. ${flagged} agendamentos foram marcados para revisão.`;
}

export function useSetProfessionalActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await api(`/api/proxy/api/v1/professionals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: isActive }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(parseApiError(body, "Erro ao alterar a situação do profissional."));
      }
      const body = (await response.json()) as { data: Professional & { flagged_for_review?: number } };
      return body.data.flagged_for_review ?? 0;
    },
    onSuccess: (flagged, { isActive }) => {
      invalidateTeamAndProcedures(queryClient);
      queryClient.invalidateQueries({ queryKey: [AVAILABILITY_KEY] });
      if (isActive) {
        toast.success("Profissional reativado.");
        return;
      }
      if (flagged > 0) {
        queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
        queryClient.invalidateQueries({ queryKey: [CLINIC_DASHBOARD_KEY] });
      }
      toast.success(flaggedMessage(flagged));
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateProfessional() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ProfessionalSchema }) => {
      const response = await api(`/api/proxy/api/v1/professionals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilePayload(data)),
      });
      if (!response.ok) throw await saveError(response, { fallback: "Erro ao salvar profissional." });
      return readProfessional(response);
    },
    onSuccess: () => {
      invalidateTeamAndProcedures(queryClient);
      toast.success("Profissional atualizado com sucesso.");
    },
    onError: notifySaveError,
  });
}

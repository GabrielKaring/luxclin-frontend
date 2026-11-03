"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import {
  api,
  fieldSaveError,
  parseApiError,
  showFieldSaveErrors,
  type FieldSaveErrorMessages,
} from "@/shared/api";
import { useAdjustPermissionsAction } from "@/shared/hooks/useAdjustPermissionsAction";
import { useFieldSaveErrorToast } from "@/shared/hooks/useFieldSaveErrorToast";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { httpLoadError } from "@/shared/lib/http-error";
import {
  invalidateTeamAndProcedures,
  professionalProfilePayload,
} from "@/shared/lib/professional-profile";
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

function saveError(response: Response, messages: FieldSaveErrorMessages) {
  return fieldSaveError(response, PROFESSIONAL_SERVER_FIELDS, messages);
}

export function showProfessionalFieldErrors(
  error: unknown,
  setError: UseFormSetError<ProfessionalSchema>,
) {
  showFieldSaveErrors(error, PROFESSIONAL_SERVER_FIELDS, setError);
}

function profilePayload(data: ProfessionalSchema) {
  return { name: data.name, ...professionalProfilePayload(data) };
}

async function readProfessional(response: Response): Promise<Professional> {
  const body = (await response.json()) as { data: Professional };
  return body.data;
}

export function useCreateProfessional() {
  const queryClient = useQueryClient();
  const adjustPermissions = useAdjustPermissionsAction();
  const notifyFieldSaveError = useFieldSaveErrorToast();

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
    onError: notifyFieldSaveError,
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
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await api(`/api/proxy/api/v1/professionals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: isActive }),
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) =>
          parseApiError(body, "Erro ao alterar a situação do profissional."),
        );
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
    onError: showError,
  });
}

export function useUpdateProfessional() {
  const queryClient = useQueryClient();
  const notifyFieldSaveError = useFieldSaveErrorToast();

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
    onError: notifyFieldSaveError,
  });
}

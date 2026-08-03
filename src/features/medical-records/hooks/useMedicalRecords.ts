"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type {
  MedicalRecord,
  PhotoType,
  RecordAddendum,
  SessionComparison,
  TimelineEntry,
} from "@/shared/types/medicalRecord";
import type { AddendumSchema, MedicalRecordSchema } from "../schemas";
import { uploadPhotos } from "../lib/uploadPhotos";
import { PatientNotFoundError, SessionNotFoundError } from "../lib/errors";

const FINALIZED_RECORD_MESSAGE =
  "Este prontuário já foi finalizado; use um adendo para complementá-lo.";

async function readError(
  response: Response,
  fallback: string,
  conflictMessage?: string
): Promise<string> {
  const body = await response.json().catch(() => ({}));
  if (conflictMessage && body?.code === "RESOURCE_CONFLICT") return conflictMessage;
  return parseApiError(body, fallback);
}

export function usePatientTimeline(patientId: string) {
  return useQuery<TimelineEntry[]>({
    queryKey: ["timeline", patientId],
    enabled: Boolean(patientId),
    retry: (failureCount, error) => !(error instanceof PatientNotFoundError) && failureCount < 1,
    queryFn: async () => {
      const entries: TimelineEntry[] = [];
      let page = 1;
      let lastPage = 1;

      do {
        const response = await api(
          `/api/proxy/api/v1/clients/${patientId}/timeline?per_page=20&page=${page}`
        );
        if (response.status === 404) throw new PatientNotFoundError();
        if (!response.ok) throw new Error("Erro ao carregar a linha do tempo.");
        const json = await response.json();
        entries.push(...(json.data ?? []));
        lastPage = json.meta?.last_page ?? page;
        page += 1;
      } while (page <= lastPage);

      return entries;
    },
  });
}
const PHOTO_URL_REVALIDATION = 30 * 60 * 1000;

export function useCompareSessions(
  patientId: string,
  sessionAId: string,
  sessionBId: string,
  enabled: boolean
) {
  return useQuery<SessionComparison>({
    queryKey: ["session-comparison", patientId, sessionAId, sessionBId],
    enabled: enabled && Boolean(patientId && sessionAId && sessionBId),
    staleTime: PHOTO_URL_REVALIDATION,
    refetchInterval: PHOTO_URL_REVALIDATION,
    retry: (failureCount, error) => !(error instanceof SessionNotFoundError) && failureCount < 1,
    queryFn: async () => {
      const params = new URLSearchParams({ session_a: sessionAId, session_b: sessionBId });
      const response = await api(
        `/api/proxy/api/v1/clients/${patientId}/compare?${params.toString()}`
      );
      if (response.status === 404) throw new SessionNotFoundError();
      if (!response.ok) throw new Error("Erro ao carregar a comparação.");
      return (await response.json()).data;
    },
  });
}

export function useCreateRecord(appointmentId: string) {
  const queryClient = useQueryClient();

  return useMutation<MedicalRecord, Error, MedicalRecordSchema>({
    mutationFn: async (data) => {
      const response = await api(`/api/proxy/api/v1/appointments/${appointmentId}/records`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(await readError(response, "Erro ao salvar o prontuário."));
      return (await response.json()).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      toast.success("Prontuário salvo.");
    },
    onError: (error) => toast.error(error.message),
  });
}

interface UpdateRecordVariables {
  data: MedicalRecordSchema;
  silent?: boolean;
}

export function useUpdateRecord(recordId: string) {
  const queryClient = useQueryClient();

  return useMutation<MedicalRecord, Error, UpdateRecordVariables>({
    mutationFn: async ({ data }) => {
      if (!recordId) throw new Error("Prontuário ainda não criado.");

      const response = await api(`/api/proxy/api/v1/records/${recordId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error(
          await readError(response, "Erro ao salvar o prontuário.", FINALIZED_RECORD_MESSAGE)
        );
      }
      return (await response.json()).data;
    },
    onSuccess: (_record, { silent }) => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      if (!silent) toast.success("Prontuário atualizado.");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUploadPhotos() {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    { appointmentId: string; recordId: string; files: File[]; type: PhotoType; onProgress?: (percent: number) => void }
  >({
    mutationFn: (variables) => uploadPhotos(variables),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      toast.success("Fotos enviadas.");
    },
  });
}

export function useFinalizeRecord() {
  const queryClient = useQueryClient();

  return useMutation<MedicalRecord, Error, string>({
    mutationFn: async (recordId) => {
      const response = await api(`/api/proxy/api/v1/records/${recordId}/finalize`, { method: "POST" });
      if (!response.ok) throw new Error(await readError(response, "Erro ao finalizar o prontuário."));
      return (await response.json()).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Prontuário finalizado.");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useAddAddendum(recordId: string) {
  const queryClient = useQueryClient();

  return useMutation<RecordAddendum, Error, AddendumSchema>({
    mutationFn: async (data) => {
      const response = await api(`/api/proxy/api/v1/records/${recordId}/addenda`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(await readError(response, "Erro ao adicionar o adendo."));
      return (await response.json()).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      toast.success("Adendo adicionado.");
    },
    onError: (error) => toast.error(error.message),
  });
}

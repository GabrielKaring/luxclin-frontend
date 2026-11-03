"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, fieldSaveError, parseApiError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { errorCode, httpLoadError, type HttpLoadError } from "@/shared/lib/http-error";
import {
  APPLIED_PRODUCTS_KEY,
  CLIENT_APPOINTMENTS_KEY,
  CLIENT_SUMMARY_KEY,
  PROFESSIONAL_DASHBOARD_KEY,
} from "@/shared/lib/queryKeys";
import type {
  AppliedProduct,
  FinalizedRecord,
  MedicalRecord,
  PhotoType,
  RecordAddendum,
  SessionComparison,
  TimelineEntry,
} from "@/shared/types/medicalRecord";
import type { AddendumSchema } from "../schemas";
import { uploadPhotos } from "../lib/uploadPhotos";
import {
  PatientNotFoundError,
  RECORD_SAVE_FAILED_MESSAGE,
  SessionNotFoundError,
} from "../lib/errors";

function readError(response: Response, fallback: string): Promise<HttpLoadError> {
  return httpLoadError(response, (body) => parseApiError(body, fallback));
}

const TIMELINE_PER_PAGE = 20;

interface TimelinePage {
  entries: TimelineEntry[];
  total: number;
  nextPage: number | null;
}

export async function fetchTimeline(patientId: string, params: URLSearchParams): Promise<TimelinePage> {
  const response = await api(
    `/api/proxy/api/v1/clients/${patientId}/timeline?${params.toString()}`
  );
  if (response.status === 404) throw new PatientNotFoundError();
  if (!response.ok) throw new Error("Erro ao carregar a linha do tempo.");

  const json = await response.json();
  const currentPage = json.meta?.current_page ?? 1;
  const lastPage = json.meta?.last_page ?? currentPage;
  const entries: TimelineEntry[] = json.data ?? [];

  return {
    entries,
    total: json.meta?.total ?? entries.length,
    nextPage: currentPage < lastPage ? currentPage + 1 : null,
  };
}

export const timelineRetry = (failureCount: number, error: Error) =>
  !(error instanceof PatientNotFoundError) && failureCount < 1;

const selectTimeline = (data: { pages: TimelinePage[] }) => ({
  entries: data.pages.flatMap((page) => page.entries),
  total: data.pages[0]?.total ?? 0,
});

export function usePatientTimeline(patientId: string) {
  return useInfiniteQuery({
    queryKey: ["timeline", patientId],
    enabled: Boolean(patientId),
    retry: timelineRetry,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchTimeline(
        patientId,
        new URLSearchParams({ per_page: String(TIMELINE_PER_PAGE), page: String(pageParam) })
      ),
    getNextPageParam: (lastPage) => lastPage.nextPage,
    select: selectTimeline,
  });
}

export function usePatientRecordForAppointment(patientId: string, appointmentId: string) {
  return useQuery<TimelineEntry | null>({
    queryKey: ["timeline", patientId, "appointment", appointmentId],
    enabled: Boolean(patientId && appointmentId),
    retry: timelineRetry,
    queryFn: async () => {
      const page = await fetchTimeline(
        patientId,
        new URLSearchParams({ appointment_id: appointmentId, per_page: "1" })
      );
      return page.entries.find((entry) => entry.appointment_id === appointmentId) ?? null;
    },
  });
}
const CLINIC_VOCABULARY_FRESHNESS = 5 * 60 * 1000;

export function useClinicProductVocabulary(enabled: boolean) {
  return useQuery<string[]>({
    queryKey: [APPLIED_PRODUCTS_KEY],
    enabled,
    staleTime: CLINIC_VOCABULARY_FRESHNESS,
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clinical/applied-products");
      if (!response.ok) throw new Error("Erro ao carregar os produtos da clínica.");

      const json = await response.json();
      const products: AppliedProduct[] = json.data ?? [];

      return products.map((product) => product.name);
    },
  });
}

export function usePatientProductHistory(patientId: string, appointmentId: string, enabled: boolean) {
  return useQuery<TimelineEntry[]>({
    queryKey: ["patient-products", patientId, appointmentId],
    enabled: enabled && Boolean(patientId && appointmentId),
    staleTime: CLINIC_VOCABULARY_FRESHNESS,
    retry: timelineRetry,
    queryFn: async () => {
      const page = await fetchTimeline(
        patientId,
        new URLSearchParams({ per_page: String(TIMELINE_PER_PAGE), page: "1" })
      );
      return page.entries.filter((entry) => entry.appointment_id !== appointmentId);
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

  return useMutation<MedicalRecord, Error>({
    mutationKey: ["medical-records", "draft", appointmentId],
    mutationFn: async () => {
      const response = await api(`/api/proxy/api/v1/appointments/${appointmentId}/records`, {
        method: "POST",
      });
      if (!response.ok) throw await readError(response, RECORD_SAVE_FAILED_MESSAGE);
      return (await response.json()).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
    },
  });
}

export interface RecordPayload {
  notes: string | null;
  skin_observations: string[];
  applied_products: string[];
}

async function putRecord(recordId: string, data: RecordPayload): Promise<MedicalRecord> {
  const response = await api(`/api/proxy/api/v1/records/${recordId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw await readError(response, RECORD_SAVE_FAILED_MESSAGE);
  return (await response.json()).data;
}

interface SaveRecordDraftVariables {
  recordId: string;
  data: RecordPayload;
}

export function useSaveRecordDraft(patientId: string, appointmentId: string) {
  const queryClient = useQueryClient();

  return useMutation<MedicalRecord, Error, SaveRecordDraftVariables>({
    mutationKey: ["medical-records", "draft", appointmentId],
    mutationFn: ({ recordId, data }) => putRecord(recordId, data),
    onSuccess: (record) => {
      const recordKey = ["timeline", patientId, "appointment", appointmentId];
      const state = queryClient.getQueryState(recordKey);
      const outdated = state?.fetchStatus === "fetching" || state?.isInvalidated === true;
      const cached = queryClient.getQueryData<TimelineEntry | null>(recordKey);

      if (cached && !outdated) {
        queryClient.setQueryData<TimelineEntry>(recordKey, {
          ...cached,
          notes: record.notes,
          skin_observations: record.skin_observations,
          applied_products: record.applied_products,
        });
      } else {
        queryClient.invalidateQueries({ queryKey: recordKey, exact: true });
      }

      queryClient.invalidateQueries({ queryKey: ["timeline", patientId], exact: true });
    },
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

  return useMutation<FinalizedRecord, Error, string>({
    mutationFn: async (recordId) => {
      const response = await api(`/api/proxy/api/v1/records/${recordId}/finalize`, { method: "POST" });
      if (response.status === 422) {
        throw await fieldSaveError(response, ["notes"], { fallback: "Erro ao finalizar o prontuário." });
      }
      if (!response.ok) throw await readError(response, "Erro ao finalizar o prontuário.");
      const { data } = (await response.json()) as { data: FinalizedRecord };
      return { ...data, commission: data.commission ?? null };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      queryClient.invalidateQueries({ queryKey: [PROFESSIONAL_DASHBOARD_KEY] });
    },
    onError: (error) => {
      if (errorCode(error) !== "RESOURCE_CONFLICT") return;

      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
  });
}

export function useAddAddendum(recordId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<RecordAddendum, Error, AddendumSchema>({
    mutationFn: async (data) => {
      const response = await api(`/api/proxy/api/v1/records/${recordId}/addenda`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw await readError(response, "Erro ao adicionar o adendo.");
      return (await response.json()).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      toast.success("Adendo adicionado.");
    },
    onError: showError,
  });
}

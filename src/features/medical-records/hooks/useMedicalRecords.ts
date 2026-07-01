"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import type {
  MedicalRecord,
  PhotoType,
  RecordAddendum,
  TimelineEntry,
} from "@/shared/types/medicalRecord";
import type { AddendumSchema, MedicalRecordSchema } from "../schemas";
import { uploadPhotos } from "../lib/uploadPhotos";

async function readError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  return (body.message as string) ?? fallback;
}

export function usePatientTimeline(patientId: string) {
  return useQuery<TimelineEntry[]>({
    queryKey: ["timeline", patientId],
    enabled: Boolean(patientId),
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/clients/${patientId}/timeline`);
      if (!response.ok) throw new Error("Erro ao carregar a linha do tempo.");
      const json = await response.json();
      return json.data ?? [];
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
    onError: (error) => toast.error(error.message),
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

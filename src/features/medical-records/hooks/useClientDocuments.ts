"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { httpLoadError } from "@/shared/lib/http-error";
import type { ClientDocument, ClientDocumentCategory } from "@/shared/types/client-document";

const DOCUMENTS_KEY = "client-documents";

function documentsPath(patientId: string, id?: string) {
  const base = `/api/proxy/api/v1/clients/${patientId}/documents`;

  return id ? `${base}/${id}` : base;
}

export function useClientDocuments(patientId: string) {
  return useQuery<ClientDocument[]>({
    queryKey: [DOCUMENTS_KEY, patientId],
    queryFn: async () => {
      const response = await api(documentsPath(patientId));
      if (!response.ok) throw new Error("Erro ao carregar os documentos do paciente.");

      const payload = (await response.json()) as { data: ClientDocument[] };

      return payload.data;
    },
  });
}

interface UploadDocumentInput {
  file: File;
  category: ClientDocumentCategory;
  name?: string;
}

export function useUploadClientDocument(patientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<ClientDocument, Error, UploadDocumentInput>({
    mutationFn: async ({ file, category, name }) => {
      const form = new FormData();
      form.append("file", file);
      form.append("category", category);
      if (name) form.append("name", name);

      const response = await api(documentsPath(patientId), { method: "POST", body: form });
      if (!response.ok) {
        throw await httpLoadError(response, (body) =>
          parseApiError(body, "Não foi possível enviar o documento."),
        );
      }

      const payload = (await response.json()) as { data: ClientDocument };

      return payload.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_KEY, patientId] });
      toast.success("Documento enviado.");
    },
    onError: showError,
  });
}

export function useDeleteClientDocument(patientId: string) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const response = await api(documentsPath(patientId, id), { method: "DELETE" });
      if (!response.ok) {
        throw await httpLoadError(response, (body) =>
          parseApiError(body, "Não foi possível excluir o documento."),
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DOCUMENTS_KEY, patientId] });
      toast.success("Documento excluído.");
    },
    onError: showError,
  });
}

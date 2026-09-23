"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { ClientNote } from "@/shared/types/client-note";

const NOTES_KEY = "client-notes";

function notesPath(patientId: string, id?: string) {
  const base = `/api/proxy/api/v1/clients/${patientId}/notes`;

  return id ? `${base}/${id}` : base;
}

export function useClientNotes(patientId: string) {
  return useQuery<ClientNote[]>({
    queryKey: [NOTES_KEY, patientId],
    queryFn: async () => {
      const response = await api(notesPath(patientId));
      if (!response.ok) throw new Error("Erro ao carregar as anotações clínicas.");

      const payload = (await response.json()) as { data: ClientNote[] };

      return payload.data;
    },
  });
}

interface SaveNoteInput {
  id?: string;
  content: string;
}

export function useSaveClientNote(patientId: string) {
  const queryClient = useQueryClient();

  return useMutation<ClientNote, Error, SaveNoteInput>({
    mutationFn: async ({ id, content }) => {
      const response = await api(notesPath(patientId, id), {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Não foi possível salvar a anotação."));
      }

      const payload = (await response.json()) as { data: ClientNote };

      return payload.data;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [NOTES_KEY, patientId] });
      toast.success(id ? "Anotação atualizada." : "Anotação registrada.");
    },
    onError: (err) => toast.error(err.message),
  });
}

export function useDeleteClientNote(patientId: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const response = await api(notesPath(patientId, id), { method: "DELETE" });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Não foi possível excluir a anotação."));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [NOTES_KEY, patientId] });
      toast.success("Anotação excluída.");
    },
    onError: (err) => toast.error(err.message),
  });
}

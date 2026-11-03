"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError } from "@/shared/lib/http-error";

export interface AuthSession {
  id: string;
  name: string | null;
  current: boolean;
  created_at: string | null;
  expires_at: string | null;
}

const SESSIONS_KEY = "auth-sessions";

export function useSessions() {
  return useQuery<AuthSession[]>({
    queryKey: [SESSIONS_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/auth/sessions");
      if (!response.ok) throw new Error("Erro ao carregar as sessões.");

      const payload = (await response.json()) as { data: AuthSession[] };

      return payload.data;
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: string | null; endsOwnAccess: boolean }>({
    mutationFn: async ({ id }) => {
      const path = id === null ? "" : `/${encodeURIComponent(id)}`;
      const response = await api(`/api/proxy/api/v1/auth/sessions${path}`, { method: "DELETE" });
      if (!response.ok) throw await httpLoadError(response, "Não foi possível encerrar a sessão.");
    },
    onSuccess: (_, { endsOwnAccess }) => {
      if (endsOwnAccess) {
        queryClient.removeQueries({ queryKey: [SESSIONS_KEY] });
        return;
      }
      queryClient.invalidateQueries({ queryKey: [SESSIONS_KEY] });
    },
  });
}

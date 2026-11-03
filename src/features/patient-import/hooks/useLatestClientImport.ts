"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError } from "@/shared/lib/http-error";
import type { ClientImport } from "../lib/clientImport";

export function useLatestClientImport() {
  return useQuery<ClientImport | null>({
    queryKey: ["client-imports", "latest"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/clients/imports/latest");
      if (!response.ok) {
        throw await httpLoadError(
          response,
          "Não foi possível consultar a última importação de pacientes.",
        );
      }

      const body = (await response.json()) as { data: ClientImport | null };
      return body.data;
    },
  });
}

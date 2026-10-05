"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { PERMISSION_MATRIX_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { PermissionMatrix } from "@/shared/types/permission";

interface PermissionMatrixResponse {
  data: PermissionMatrix;
}

export function usePermissionMatrix() {
  return useQuery<PermissionMatrix>({
    queryKey: [PERMISSION_MATRIX_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/settings/permissions");
      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Erro ao carregar as permissões da equipe.",
          parseRetryAfterSeconds(response),
        );
      }
      const { data }: PermissionMatrixResponse = await response.json();
      return data;
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

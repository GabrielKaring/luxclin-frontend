"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { type PermissionMatrixPayload, toPermissionMatrix } from "@/shared/lib/permissionMatrix";
import { PERMISSION_MATRIX_KEY } from "@/shared/lib/queryKeys";
import type { PermissionMatrix } from "@/shared/types/permission";

interface PermissionMatrixResponse {
  data: PermissionMatrixPayload;
}

export function usePermissionMatrix({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<PermissionMatrix>({
    queryKey: [PERMISSION_MATRIX_KEY],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/settings/permissions");
      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar as permissões da equipe.");
      }
      const { data }: PermissionMatrixResponse = await response.json();
      return toPermissionMatrix(data);
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
    enabled,
  });
}

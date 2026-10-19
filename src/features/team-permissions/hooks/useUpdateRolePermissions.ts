"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/shared/api";
import { PERMISSION_MATRIX_KEY } from "@/shared/lib/queryKeys";
import type { PermissionMatrix, PermissionMatrixRole } from "@/shared/types/permission";

export class RolePermissionsUpdateError extends Error {
  constructor(
    readonly body: unknown,
    readonly status: number,
  ) {
    super("Erro ao salvar as permissões do papel.");
    this.name = "RolePermissionsUpdateError";
  }
}

interface UpdateRolePermissionsInput {
  role: string;
  permissions: string[];
}

interface RoleResponse {
  data: PermissionMatrixRole;
}

export function useUpdateRolePermissions() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation<PermissionMatrixRole, RolePermissionsUpdateError, UpdateRolePermissionsInput>({
    mutationFn: async ({ role, permissions }) => {
      const response = await api(
        `/api/proxy/api/v1/settings/permissions/${encodeURIComponent(role)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permissions }),
        },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new RolePermissionsUpdateError(body, response.status);
      }
      const { data }: RoleResponse = await response.json();
      return data;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<PermissionMatrix>([PERMISSION_MATRIX_KEY], (matrix) =>
        matrix
          ? {
              ...matrix,
              roles: matrix.roles.map((role) => (role.name === saved.name ? saved : role)),
            }
          : matrix,
      );
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      router.refresh();
    },
  });
}

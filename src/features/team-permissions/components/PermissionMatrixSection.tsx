"use client";

import Link from "next/link";
import { toast } from "sonner";
import { parseFieldErrors } from "@/shared/api";
import { useActionErrorToast } from "@/shared/hooks/useActionErrorToast";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { usePermissionMatrix } from "@/shared/hooks/usePermissionMatrix";
import { record } from "@/shared/lib/billing/normalize";
import { isUserRetryable } from "@/shared/lib/http-error";
import { useCan } from "@/shared/providers/permissions-provider";
import type { PermissionMatrix, PermissionMatrixRole } from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import { LuxLinesSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { useRoleDrafts } from "../hooks/useRoleDrafts";
import {
  RolePermissionsUpdateError,
  useUpdateRolePermissions,
} from "../hooks/useUpdateRolePermissions";
import { saveFailureCode, saveFailureMessage, toRoleErrors } from "../lib/roleErrors";
import { PermissionMatrixRoleList } from "./PermissionMatrixRoleList";
import { PermissionMatrixTable, type PermissionMatrixTableProps } from "./PermissionMatrixTable";

function inDisplayOrder(matrix: PermissionMatrix, selected: readonly string[]): string[] {
  return matrix.modules
    .flatMap((module) => module.permissions.map((permission) => permission.key))
    .filter((key) => selected.includes(key));
}

export function PermissionMatrixSection() {
  const hydrated = useHydrated();
  const { data: matrix, isPending, isError, error, isFetching, refetch } = usePermissionMatrix();
  const update = useUpdateRolePermissions();
  const drafts = useRoleDrafts();
  const showError = useActionErrorToast();
  const seesTeam = useCan("users.view");

  async function save(role: PermissionMatrixRole) {
    if (!matrix) return;

    const permissions = inDisplayOrder(matrix, drafts.selectedFor(role));
    const label = roleLabel(role.name);

    try {
      await update.mutateAsync({ role: role.name, permissions });
      drafts.settle(role.name);
      toast.success(`Permissões de ${label} salvas.`);
    } catch (err) {
      const body = err instanceof RolePermissionsUpdateError ? err.body : undefined;
      const fields = parseFieldErrors(body);

      if (Object.keys(fields).length > 0) {
        drafts.fail(role.name, toRoleErrors(fields, permissions));
        return;
      }

      showError(saveFailureCode(body), saveFailureMessage(body, label), record(body)?.status);
    }
  }

  function matrixProps(loaded: PermissionMatrix): PermissionMatrixTableProps {
    return {
      matrix: loaded,
      locked: !hydrated || update.isPending,
      savingRole: update.isPending ? update.variables?.role : undefined,
      selectedFor: drafts.selectedFor,
      isDirty: drafts.isDirty,
      errorsFor: drafts.errorsFor,
      onToggle: drafts.toggle,
      onSave: save,
    };
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-h2">Permissões da equipe</h2>
        <p className="text-body-sm text-neutral-600">
          Marque o que cada papel pode fazer na clínica e salve o papel alterado. A mudança vale
          no próximo acesso de quem tem o papel; se você alterar o seu próprio papel, vê a
          mudança na hora.
        </p>
        <p className="text-body-sm text-neutral-600">
          O papel de cada pessoa é escolhido ao convidá-la em{" "}
          {seesTeam ? (
            <Link
              href="/settings?section=team"
              replace
              scroll={false}
              className="font-semibold text-action underline-offset-4 hover:underline"
            >
              Equipe
            </Link>
          ) : (
            "Equipe"
          )}{" "}
          ou ao cadastrá-la em Profissionais.
        </p>
      </div>

      {isPending && <LuxLinesSkeleton label="Carregando as permissões da equipe" />}

      {!isPending && isError && !matrix && (
        <LuxLoadFailed
          title="Não foi possível carregar as permissões da equipe"
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
            ) : undefined
          }
        />
      )}

      {matrix && (
        <>
          <PermissionMatrixRoleList {...matrixProps(matrix)} />
          <div className="hidden md:block">
            <PermissionMatrixTable {...matrixProps(matrix)} />
          </div>
        </>
      )}
    </section>
  );
}

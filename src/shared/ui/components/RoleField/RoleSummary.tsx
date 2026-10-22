"use client";

import { useId } from "react";
import { usePermissionMatrix } from "@/shared/hooks/usePermissionMatrix";
import { grantedModules } from "@/shared/lib/permissionMatrix";
import { useCan } from "@/shared/providers/permissions-provider";
import type { PermissionMatrix } from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import { LuxRetryButton } from "../../primitives/lux-load-failed";
import { LuxLinesSkeleton } from "../../primitives/lux-skeleton";

function GrantedPermissions({ matrix, role }: Readonly<{ matrix: PermissionMatrix; role: string }>) {
  const modules = grantedModules(matrix, role);

  if (modules.length === 0) {
    return <p className="text-body-sm text-neutral-600">Este papel não tem permissões nesta clínica.</p>;
  }

  return (
    <div className="space-y-2.5">
      {modules.map((module) => (
        <div key={module.key} className="min-w-0">
          <p className="text-caption font-semibold text-neutral-700">{module.label}</p>
          <ul aria-label={module.label} className="text-body-sm list-disc space-y-0.5 pl-5 break-words">
            {module.permissions.map((permission) => (
              <li key={permission.key}>{permission.label}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function roleIsAdjustable(matrix: PermissionMatrix | undefined, role: string): boolean {
  return matrix?.roles.find((entry) => entry.name === role)?.editable !== false;
}

export function RoleSummary({ role }: Readonly<{ role: string }>) {
  const headingId = useId();
  const managesTeam = useCan("settings.manage-team");
  const { data: matrix, isPending, isError, isFetching, refetch } = usePermissionMatrix({
    enabled: managesTeam,
  });

  if (!managesTeam) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 space-y-3 rounded-lg border border-neutral-100 bg-neutral-50 p-3.5"
    >
      <h3 id={headingId} className="text-body-sm font-semibold">
        O que {roleLabel(role)} pode fazer nesta clínica
      </h3>

      {isPending && <LuxLinesSkeleton label="Carregando o que este papel pode fazer" rows={3} />}

      {!isPending && isError && !matrix && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body-sm flex-1 text-danger-fg">
            Não foi possível carregar o que este papel pode fazer.
          </p>
          <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
        </div>
      )}

      {matrix && <GrantedPermissions matrix={matrix} role={role} />}

      {roleIsAdjustable(matrix, role) && (
        <p className="text-caption text-neutral-600">
          As permissões são do papel: ajustá-las vale para todos com este papel.
        </p>
      )}
    </section>
  );
}

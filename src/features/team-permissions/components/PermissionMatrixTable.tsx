"use client";

import { Button, Checkbox, LuxTable, LuxTd, LuxTh, LuxTr } from "@/shared/ui";
import { planLabel } from "@/shared/lib/billing/labels";
import type {
  PermissionMatrix,
  PermissionMatrixEntry,
  PermissionMatrixModule,
  PermissionMatrixRole,
} from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import type { RoleErrors } from "../lib/roleErrors";

function unavailableNote(module: PermissionMatrixModule): string {
  const plan = planLabel(module.requiredPlan ?? undefined);

  return plan ? `Disponível no plano ${plan}` : "Indisponível no plano da clínica";
}

function moduleNoteId(module: PermissionMatrixModule): string {
  return `permission-module-${module.key}-plan`;
}

interface PermissionMatrixTableProps {
  matrix: PermissionMatrix;
  locked: boolean;
  savingRole?: string;
  selectedFor: (role: PermissionMatrixRole) => readonly string[];
  isDirty: (role: PermissionMatrixRole) => boolean;
  errorsFor: (roleName: string) => RoleErrors | undefined;
  onToggle: (role: PermissionMatrixRole, key: string, checked: boolean) => void;
  onSave: (role: PermissionMatrixRole) => void;
}

export function PermissionMatrixTable({
  matrix,
  locked,
  savingRole,
  selectedFor,
  isDirty,
  errorsFor,
  onToggle,
  onSave,
}: Readonly<PermissionMatrixTableProps>) {
  const columns = matrix.roles.length + 1;

  function renderCell(
    role: PermissionMatrixRole,
    module: PermissionMatrixModule,
    permission: PermissionMatrixEntry,
  ) {
    const id = `permission-${role.name}-${permission.key}`;
    const error = errorsFor(role.name)?.cells[permission.key];
    const describedBy = [
      module.available ? undefined : moduleNoteId(module),
      error ? `${id}-error` : undefined,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <LuxTd key={role.name} className="text-center">
        <div className="flex flex-col items-center gap-1">
          <Checkbox
            id={id}
            aria-label={`${permission.label}: ${roleLabel(role.name)}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy || undefined}
            checked={selectedFor(role).includes(permission.key)}
            disabled={
              !role.editable || !module.available || locked || savingRole === role.name
            }
            onCheckedChange={(checked) => onToggle(role, permission.key, checked === true)}
          />
          {error && (
            <p id={`${id}-error`} className="text-caption text-danger-fg">
              {error}
            </p>
          )}
        </div>
      </LuxTd>
    );
  }

  function renderSave(role: PermissionMatrixRole) {
    const label = roleLabel(role.name);
    const errors = errorsFor(role.name);
    const error = errors?.role;
    const failedCells = Object.keys(errors?.cells ?? {}).length;

    return (
      <LuxTd key={role.name} className="text-center align-top">
        {role.editable ? (
          <div className="flex flex-col items-center gap-1">
            <Button
              size="sm"
              aria-label={`Salvar permissões de ${label}`}
              disabled={locked || !isDirty(role)}
              onClick={() => onSave(role)}
            >
              {savingRole === role.name ? "Salvando…" : "Salvar"}
            </Button>
            {error && (
              <p role="alert" className="text-caption text-danger-fg">
                {error}
              </p>
            )}
            {failedCells > 0 && (
              <p role="alert" className="text-caption text-danger-fg">
                {failedCells === 1
                  ? `${label} não foi salvo: 1 permissão com erro.`
                  : `${label} não foi salvo: ${failedCells} permissões com erro.`}
              </p>
            )}
          </div>
        ) : (
          <span className="text-caption">Não editável</span>
        )}
      </LuxTd>
    );
  }

  return (
    <LuxTable label="Permissões por papel">
      <thead>
        <tr>
          <LuxTh>Permissão</LuxTh>
          {matrix.roles.map((role) => (
            <LuxTh key={role.name} className="text-center">
              {roleLabel(role.name)}
            </LuxTh>
          ))}
        </tr>
      </thead>
      {matrix.modules.map((module) => (
        <tbody key={module.key}>
          <tr className="border-b border-neutral-100">
            <th
              scope="rowgroup"
              colSpan={columns}
              className="bg-neutral-50 px-4 py-2 text-left text-body-sm font-semibold"
            >
              {module.label}
              {!module.available && (
                <span
                  id={moduleNoteId(module)}
                  className="ml-2 text-caption font-normal text-neutral-600"
                >
                  {unavailableNote(module)}
                </span>
              )}
            </th>
          </tr>
          {module.permissions.map((permission) => (
            <LuxTr key={permission.key}>
              <th scope="row" className="px-4 py-3 text-left font-normal">
                {permission.label}
              </th>
              {matrix.roles.map((role) => renderCell(role, module, permission))}
            </LuxTr>
          ))}
        </tbody>
      ))}
      <tfoot>
        <tr className="border-t border-neutral-200">
          <LuxTd />
          {matrix.roles.map((role) => renderSave(role))}
        </tr>
      </tfoot>
    </LuxTable>
  );
}

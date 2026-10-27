"use client";

import { Checkbox, LuxTable, LuxTd, LuxTh, LuxTr } from "@/shared/ui";
import type {
  PermissionMatrix,
  PermissionMatrixEntry,
  PermissionMatrixModule,
  PermissionMatrixRole,
} from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import { unavailableNote } from "../lib/planNote";
import type { RoleErrors } from "../lib/roleErrors";
import { RoleSaveControl } from "./RoleSaveControl";

function moduleNoteId(module: PermissionMatrixModule): string {
  return `permission-module-${module.key}-plan`;
}

export interface PermissionMatrixTableProps {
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
    return (
      <LuxTd key={role.name} className="text-center align-top">
        {role.editable ? (
          <RoleSaveControl
            role={role}
            locked={locked}
            savingRole={savingRole}
            isDirty={isDirty}
            errorsFor={errorsFor}
            onSave={onSave}
            className="items-center"
          />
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

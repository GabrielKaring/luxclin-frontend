"use client";

import { useState } from "react";
import { cn } from "@/shared/lib/utils";
import type {
  PermissionMatrixEntry,
  PermissionMatrixModule,
  PermissionMatrixRole,
} from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import {
  Card,
  CARD_FRAME,
  Checkbox,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { unavailableNote } from "../lib/planNote";
import { hasSaveErrors } from "../lib/roleErrors";
import type { PermissionMatrixTableProps } from "./PermissionMatrixTable";
import { RoleSaveControl } from "./RoleSaveControl";

const PREFIX = "permission-mobile";

function firstEditable(roles: readonly PermissionMatrixRole[]): PermissionMatrixRole | undefined {
  return roles.find((role) => role.editable) ?? roles[0];
}

type PermissionItemProps = Pick<
  PermissionMatrixTableProps,
  "locked" | "savingRole" | "selectedFor" | "errorsFor" | "onToggle"
> & {
  role: PermissionMatrixRole;
  module: PermissionMatrixModule;
  permission: PermissionMatrixEntry;
};

function PermissionItem({
  role,
  module,
  permission,
  locked,
  savingRole,
  selectedFor,
  errorsFor,
  onToggle,
}: Readonly<PermissionItemProps>) {
  const id = `${PREFIX}-${role.name}-${permission.key}`;
  const error = errorsFor(role.name)?.cells[permission.key];
  const describedBy = [
    module.available ? undefined : `${PREFIX}-module-${module.key}-plan`,
    error ? `${id}-error` : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Checkbox
        id={id}
        className="mt-0.5"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        checked={selectedFor(role).includes(permission.key)}
        disabled={!role.editable || !module.available || locked || savingRole === role.name}
        onCheckedChange={(checked) => onToggle(role, permission.key, checked === true)}
      />
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={id} className="block text-body-sm font-normal leading-snug">
          {permission.label}
        </Label>
        {error && (
          <p id={`${id}-error`} className="text-caption text-danger-fg">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

export function PermissionMatrixRoleList(props: Readonly<PermissionMatrixTableProps>) {
  const { matrix, locked, savingRole, isDirty, errorsFor } = props;
  const [roleName, setRoleName] = useState(() => firstEditable(matrix.roles)?.name);
  const role =
    matrix.roles.find((candidate) => candidate.name === roleName) ?? firstEditable(matrix.roles);

  if (!role) return null;

  const label = roleLabel(role.name);
  const failedSave = (option: PermissionMatrixRole) => hasSaveErrors(errorsFor(option.name));
  const others = matrix.roles.filter((other) => other.name !== role.name);
  const failed = others.filter(failedSave);
  const pending = others.filter((other) => isDirty(other) && !failedSave(other));

  function optionLabel(option: PermissionMatrixRole): string {
    if (failedSave(option)) return `${roleLabel(option.name)} (erro ao salvar)`;
    if (isDirty(option)) return `${roleLabel(option.name)} (alteração não salva)`;

    return roleLabel(option.name);
  }

  return (
    <div className="space-y-4 md:hidden">
      <div className="space-y-1.5">
        <Label htmlFor={`${PREFIX}-role`}>Papel</Label>
        <Select value={role.name} onValueChange={setRoleName}>
          <SelectTrigger id={`${PREFIX}-role`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {matrix.roles.map((option) => (
              <SelectItem key={option.name} value={option.name}>
                {optionLabel(option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {failed.length > 0 && (
          <p className="text-caption text-danger-fg">
            Erro ao salvar {failed.map((other) => roleLabel(other.name)).join(", ")}: escolha o
            papel para ver o que foi recusado.
          </p>
        )}
        {pending.length > 0 && (
          <p className="text-caption text-warning-fg">
            Alteração não salva em {pending.map((other) => roleLabel(other.name)).join(", ")}.
          </p>
        )}
        {!role.editable && <p className="text-caption">{label} não é editável.</p>}
      </div>

      <fieldset className="min-w-0 space-y-4">
        <legend className="sr-only">Permissões de {label}</legend>
        {matrix.modules.map((module) => (
          <section
            key={module.key}
            aria-labelledby={`${PREFIX}-module-${module.key}`}
            className={cn(CARD_FRAME, "overflow-hidden")}
          >
            <div className="bg-neutral-50 px-4 py-2">
              <h3 id={`${PREFIX}-module-${module.key}`} className="text-body-sm font-semibold">
                {module.label}
              </h3>
              {!module.available && (
                <p
                  id={`${PREFIX}-module-${module.key}-plan`}
                  className="text-caption text-neutral-600"
                >
                  {unavailableNote(module)}
                </p>
              )}
            </div>
            <ul className="divide-y divide-neutral-100">
              {module.permissions.map((permission) => (
                <PermissionItem
                  key={permission.key}
                  role={role}
                  module={module}
                  permission={permission}
                  locked={locked}
                  savingRole={savingRole}
                  selectedFor={props.selectedFor}
                  errorsFor={errorsFor}
                  onToggle={props.onToggle}
                />
              ))}
            </ul>
          </section>
        ))}
      </fieldset>

      {role.editable && (
        <Card className="sticky bottom-0 z-10 p-3">
          <RoleSaveControl
            role={role}
            locked={locked}
            savingRole={savingRole}
            isDirty={isDirty}
            errorsFor={errorsFor}
            onSave={props.onSave}
            size="default"
          />
        </Card>
      )}
    </div>
  );
}

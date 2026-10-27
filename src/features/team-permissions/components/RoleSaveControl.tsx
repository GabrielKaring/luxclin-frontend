"use client";

import { cn } from "@/shared/lib/utils";
import type { PermissionMatrixRole } from "@/shared/types/permission";
import { roleLabel } from "@/shared/types/user";
import { Button } from "@/shared/ui";
import { failedCellsMessage, type RoleErrors } from "../lib/roleErrors";

interface RoleSaveControlProps {
  role: PermissionMatrixRole;
  locked: boolean;
  savingRole?: string;
  isDirty: (role: PermissionMatrixRole) => boolean;
  errorsFor: (roleName: string) => RoleErrors | undefined;
  onSave: (role: PermissionMatrixRole) => void;
  size?: "sm" | "default";
  className?: string;
}

export function RoleSaveControl({
  role,
  locked,
  savingRole,
  isDirty,
  errorsFor,
  onSave,
  size = "sm",
  className,
}: Readonly<RoleSaveControlProps>) {
  const label = roleLabel(role.name);
  const errors = errorsFor(role.name);
  const failedCells = Object.keys(errors?.cells ?? {}).length;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Button
        size={size}
        aria-label={`Salvar permissões de ${label}`}
        disabled={locked || !isDirty(role)}
        onClick={() => onSave(role)}
      >
        {savingRole === role.name ? "Salvando…" : "Salvar"}
      </Button>
      {errors?.role && (
        <p role="alert" className="text-caption text-danger-fg">
          {errors.role}
        </p>
      )}
      {failedCells > 0 && (
        <p role="alert" className="text-caption text-danger-fg">
          {failedCellsMessage(label, failedCells)}
        </p>
      )}
    </div>
  );
}

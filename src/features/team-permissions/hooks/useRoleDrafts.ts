"use client";

import { useState } from "react";
import type { PermissionMatrixRole } from "@/shared/types/permission";
import type { RoleErrors } from "../lib/roleErrors";

function sameMembers(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((key) => right.includes(key));
}

function withoutCell(errors: RoleErrors, key: string): RoleErrors {
  const cells = { ...errors.cells };
  delete cells[key];

  return { ...errors, cells };
}

function withoutRole<T>(record: Readonly<Record<string, T>>, roleName: string): Record<string, T> {
  const next = { ...record };
  delete next[roleName];

  return next;
}

export function useRoleDrafts() {
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [errors, setErrors] = useState<Record<string, RoleErrors>>({});

  function selectedFor(role: PermissionMatrixRole): readonly string[] {
    return drafts[role.name] ?? role.permissions;
  }

  function isDirty(role: PermissionMatrixRole): boolean {
    const draft = drafts[role.name];

    return draft !== undefined && !sameMembers(draft, role.permissions);
  }

  function removesPermissions(role: PermissionMatrixRole): boolean {
    const draft = drafts[role.name];

    return draft !== undefined && role.permissions.some((key) => !draft.includes(key));
  }

  function toggle(role: PermissionMatrixRole, key: string, checked: boolean) {
    setDrafts((previous) => {
      const current = (previous[role.name] ?? role.permissions).filter((item) => item !== key);

      return { ...previous, [role.name]: checked ? [...current, key] : current };
    });
    setErrors((previous) => {
      const roleErrors = previous[role.name];
      if (!roleErrors?.cells[key]) return previous;

      return { ...previous, [role.name]: withoutCell(roleErrors, key) };
    });
  }

  function settle(roleName: string) {
    setDrafts((previous) => withoutRole(previous, roleName));
    setErrors((previous) => withoutRole(previous, roleName));
  }

  function fail(roleName: string, roleErrors: RoleErrors) {
    setErrors((previous) => ({ ...previous, [roleName]: roleErrors }));
  }

  return {
    selectedFor,
    isDirty,
    removesPermissions,
    errorsFor: (roleName: string): RoleErrors | undefined => errors[roleName],
    toggle,
    settle,
    fail,
  };
}

"use client";

import { ROLE_LABELS, type StaffRole } from "@/shared/types/user";
import { Label } from "../../primitives/label";
import { NativeSelect } from "../NativeSelect";
import { RoleSummary } from "./RoleSummary";

export interface RoleFieldProps {
  id: string;
  value: StaffRole;
  roles: readonly StaffRole[];
  onChange: (role: StaffRole) => void;
  onBlur?: () => void;
  name?: string;
  label?: string;
  disabled?: boolean;
  hint?: string;
  error?: string;
}

export function RoleField({
  id,
  value,
  roles,
  onChange,
  onBlur,
  name,
  label = "Papel",
  disabled,
  hint,
  error,
}: Readonly<RoleFieldProps>) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="space-y-1">
        <Label htmlFor={id}>{label}</Label>
        <NativeSelect
          id={id}
          name={name}
          value={value}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value as StaffRole)}
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </NativeSelect>
        {hint && (
          <p id={hintId} className="text-caption text-neutral-600">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} className="text-body-sm text-danger-fg">
            {error}
          </p>
        )}
      </div>

      <RoleSummary role={value} />
    </div>
  );
}

export { ReceptionistNotice } from "./ReceptionistNotice";
export { RoleSummary } from "./RoleSummary";

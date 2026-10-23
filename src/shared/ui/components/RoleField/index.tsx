"use client";

import { ROLE_LABELS, type StaffRole } from "@/shared/types/user";
import { Label } from "../../primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../primitives/select";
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
        <Select
          name={name}
          value={value}
          disabled={disabled}
          onValueChange={(next) => {
            if (next) onChange(next as StaffRole);
          }}
        >
          <SelectTrigger
            id={id}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            onBlur={onBlur}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map((role) => (
              <SelectItem key={role} value={role}>
                {ROLE_LABELS[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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

export { RoleSummary } from "./RoleSummary";

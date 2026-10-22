"use client";

import { type Control, Controller, useWatch } from "react-hook-form";
import { jobTitleSuggestions } from "@/shared/lib/job-titles";
import { ROLE_LABELS, type StaffRole } from "@/shared/types/user";
import {
  Checkbox,
  Input,
  Label,
  ProfileFields,
  ReceptionistNotice,
  RoleField,
} from "@/shared/ui";
import { createsProfile } from "../lib/roles";
import type { RoleProfileValues } from "../schemas";

const COMMON_JOB_TITLES = jobTitleSuggestions(undefined);

interface RoleProfileFieldsProps<T extends RoleProfileValues> {
  control: Control<T>;
  idPrefix: string;
  roles: readonly StaffRole[];
  roleError?: string;
  roleReadOnly?: boolean;
  hasProfile?: boolean;
}

function ReadOnlyOwnerRole({ id }: Readonly<{ id: string }>) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>Papel</Label>
      <Input
        id={id}
        value={ROLE_LABELS.owner}
        readOnly
        disabled
        className="opacity-60 cursor-not-allowed"
      />
    </div>
  );
}

export function RoleProfileFields<T extends RoleProfileValues>({
  control,
  idPrefix,
  roles,
  roleError,
  roleReadOnly = false,
  hasProfile = false,
}: Readonly<RoleProfileFieldsProps<T>>) {
  const roleControl = control as unknown as Control<RoleProfileValues>;
  const [role, isProfessional] = useWatch({
    control: roleControl,
    name: ["role", "is_professional"],
  });
  const roleId = `${idPrefix}-role`;
  const isProfessionalId = `${idPrefix}-is-professional`;

  return (
    <>
      {roleReadOnly ? (
        <ReadOnlyOwnerRole id={roleId} />
      ) : (
        <Controller
          control={roleControl}
          name="role"
          render={({ field }) => (
            <RoleField
              id={roleId}
              name={field.name}
              value={field.value}
              roles={roles}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={roleError}
            />
          )}
        />
      )}

      {role === "receptionist" && <ReceptionistNotice />}

      {role === "owner" && !hasProfile && (
        <div className="flex items-center gap-3">
          <Controller
            control={roleControl}
            name="is_professional"
            render={({ field }) => (
              <Checkbox
                id={isProfessionalId}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
          <Label htmlFor={isProfessionalId}>Também atende</Label>
        </div>
      )}

      {createsProfile(role, isProfessional, hasProfile) && (
        <ProfileFields
          control={roleControl}
          idPrefix={idPrefix}
          jobTitleSuggestions={COMMON_JOB_TITLES}
        />
      )}
    </>
  );
}

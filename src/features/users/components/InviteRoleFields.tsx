"use client";

import { type Control, Controller, useWatch } from "react-hook-form";
import { jobTitleSuggestions } from "@/shared/lib/job-titles";
import { ASSIGNABLE_ROLES, STAFF_ROLES } from "@/shared/types/user";
import { Checkbox, Label, ProfileFields, ReceptionistNotice, RoleField } from "@/shared/ui";
import { attendsPatients } from "../lib/roles";
import type { CreateUserSchema } from "../schemas";

const COMMON_JOB_TITLES = jobTitleSuggestions(undefined);

interface InviteRoleFieldsProps {
  control: Control<CreateUserSchema>;
  actorIsOwner: boolean;
  roleError?: string;
}

export function InviteRoleFields({
  control,
  actorIsOwner,
  roleError,
}: Readonly<InviteRoleFieldsProps>) {
  const [role, isProfessional] = useWatch({ control, name: ["role", "is_professional"] });

  return (
    <>
      <Controller
        control={control}
        name="role"
        render={({ field }) => (
          <RoleField
            id="user-role"
            name={field.name}
            value={field.value}
            roles={actorIsOwner ? STAFF_ROLES : ASSIGNABLE_ROLES}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={roleError}
          />
        )}
      />

      {role === "receptionist" && <ReceptionistNotice />}

      {role === "owner" && (
        <div className="flex items-center gap-3">
          <Controller
            control={control}
            name="is_professional"
            render={({ field }) => (
              <Checkbox
                id="user-is-professional"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
          <Label htmlFor="user-is-professional">Também atende</Label>
        </div>
      )}

      {attendsPatients(role, isProfessional) && (
        <ProfileFields
          control={control}
          idPrefix="user"
          jobTitleSuggestions={COMMON_JOB_TITLES}
        />
      )}
    </>
  );
}

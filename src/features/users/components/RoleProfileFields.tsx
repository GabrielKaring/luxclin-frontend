"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { jobTitleSuggestions } from "@/shared/lib/job-titles";
import { useCan } from "@/shared/providers/permissions-provider";
import type { StaffRole } from "@/shared/types/user";
import { Checkbox, Label, ProfileFields, RoleField } from "@/shared/ui";
import { createsProfile } from "../lib/roles";
import type { RoleProfileValues } from "../schemas";

interface RoleProfileFieldsProps {
  idPrefix: string;
  roles: readonly StaffRole[];
  hasProfile?: boolean;
}

export function RoleProfileFields({
  idPrefix,
  roles,
  hasProfile = false,
}: Readonly<RoleProfileFieldsProps>) {
  const { control, formState } = useFormContext<RoleProfileValues>();
  const [role, isProfessional] = useWatch({
    control,
    name: ["role", "is_professional"],
  });
  const showsProfile = createsProfile(role, isProfessional, hasProfile);
  const seesTeam = useCan("professionals.view");
  const team = useProfessionalOptions({ enabled: showsProfile && seesTeam });
  const isProfessionalId = `${idPrefix}-is-professional`;

  return (
    <>
      <Controller
        control={control}
        name="role"
        render={({ field }) => (
          <RoleField
            id={`${idPrefix}-role`}
            name={field.name}
            value={field.value}
            roles={roles}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={formState.errors.role?.message}
          />
        )}
      />

      {role === "owner" && !hasProfile && (
        <div className="flex items-center gap-3">
          <Controller
            control={control}
            name="is_professional"
            render={({ field }) => (
              <Checkbox
                id={isProfessionalId}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
              />
            )}
          />
          <Label htmlFor={isProfessionalId}>Também atende</Label>
        </div>
      )}

      {showsProfile && (
        <ProfileFields
          control={control}
          idPrefix={idPrefix}
          jobTitleSuggestions={jobTitleSuggestions(team.data)}
        />
      )}
    </>
  );
}

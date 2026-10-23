"use client";

import { type Control, Controller } from "react-hook-form";
import { useCan } from "@/shared/providers/permissions-provider";
import { ASSIGNABLE_ROLES } from "@/shared/types/user";
import { RoleField } from "@/shared/ui";
import type { ProfessionalSchema } from "../schemas";
import { ReceptionistNotice } from "./ReceptionistNotice";

interface ProfessionalRoleFieldProps {
  control: Control<ProfessionalSchema>;
  error?: string;
}

export function ProfessionalRoleField({ control, error }: Readonly<ProfessionalRoleFieldProps>) {
  const managesUsers = useCan("users.manage");

  return (
    <Controller
      control={control}
      name="role"
      render={({ field }) => (
        <div className="flex min-w-0 flex-col gap-3">
          <RoleField
            id="professional-role"
            name={field.name}
            value={field.value}
            roles={ASSIGNABLE_ROLES}
            onChange={field.onChange}
            onBlur={field.onBlur}
            disabled={!managesUsers}
            hint={
              managesUsers ? undefined : "Para escolher outro papel, é preciso poder gerenciar usuários."
            }
            error={error}
          />
          {field.value === "receptionist" && <ReceptionistNotice />}
        </div>
      )}
    />
  );
}

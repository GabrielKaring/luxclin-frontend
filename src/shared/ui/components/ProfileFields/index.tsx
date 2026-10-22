"use client";

import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { useActiveProcedures } from "@/shared/hooks/useActiveProcedures";
import type { ProfessionalProfileValues } from "@/shared/lib/professional-profile";
import { Input } from "../../primitives/input";
import { Label } from "../../primitives/label";
import { LuxSuggestInput } from "../../primitives/lux-suggest-input";
import { ProcedureMultiSelect } from "./ProcedureMultiSelect";

type ProfileFormValues = FieldValues & ProfessionalProfileValues;

export interface ProfileFieldsProps<T extends ProfileFormValues> {
  control: Control<T>;
  idPrefix: string;
  jobTitleSuggestions: readonly string[];
  jobTitleHint?: string;
}

function FieldError({ id, message }: Readonly<{ id?: string; message?: string }>) {
  return message ? (
    <p id={id} className="text-body-sm text-danger-fg">
      {message}
    </p>
  ) : null;
}

function jobTitleDescription(
  hintId: string,
  errorId: string,
  hasHint: boolean,
  hasError: boolean,
): string | undefined {
  if (hasError) return errorId;
  return hasHint ? hintId : undefined;
}

export function ProfileFields<T extends ProfileFormValues>({
  control,
  idPrefix,
  jobTitleSuggestions,
  jobTitleHint,
}: Readonly<ProfileFieldsProps<T>>) {
  const procedures = useActiveProcedures();
  const jobTitleId = `${idPrefix}-job-title`;
  const registrationId = `${idPrefix}-registration`;
  const hintId = `${jobTitleId}-hint`;
  const errorId = `${jobTitleId}-error`;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          control={control}
          name={"job_title" as FieldPath<T>}
          render={({ field, fieldState }) => (
            <div className="min-w-0 space-y-1">
              <Label htmlFor={jobTitleId}>Função *</Label>
              <LuxSuggestInput
                id={jobTitleId}
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                suggestions={jobTitleSuggestions}
                placeholder="Ex: Esteticista"
                aria-invalid={!!fieldState.error}
                aria-describedby={jobTitleDescription(
                  hintId,
                  errorId,
                  !!jobTitleHint,
                  !!fieldState.error,
                )}
              />
              {jobTitleHint && !fieldState.error && (
                <p id={hintId} className="text-caption text-neutral-600">
                  {jobTitleHint}
                </p>
              )}
              <FieldError id={errorId} message={fieldState.error?.message} />
            </div>
          )}
        />

        <Controller
          control={control}
          name={"council_registration" as FieldPath<T>}
          render={({ field, fieldState }) => (
            <div className="min-w-0 space-y-1">
              <Label htmlFor={registrationId}>Registro profissional</Label>
              <Input
                id={registrationId}
                placeholder="CRM / CRBM / CREFITO"
                aria-invalid={!!fieldState.error}
                {...field}
              />
              <FieldError message={fieldState.error?.message} />
            </div>
          )}
        />
      </div>

      <Controller
        control={control}
        name={"procedure_ids" as FieldPath<T>}
        render={({ field, fieldState }) => (
          <ProcedureMultiSelect
            options={procedures.data}
            loadFailed={procedures.isError}
            isRetrying={procedures.isFetching}
            onRetry={() => procedures.refetch()}
            selected={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
    </>
  );
}

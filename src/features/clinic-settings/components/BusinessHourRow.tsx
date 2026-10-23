"use client";

import { Controller, useFormContext } from "react-hook-form";
import {
  Button,
  Checkbox,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import { copyTargets } from "../lib/businessHours";
import { HOURS_GRID_CLASS, MOBILE_COLUMN_LABEL_CLASS } from "../lib/styles";
import { TIME_OPTIONS } from "@/shared/lib/clinic-schedule";
import type { ClinicSettingsSchema } from "../schemas";

type TimeFieldName =
  | `business_hours.${number}.opening_time`
  | `business_hours.${number}.closing_time`;

interface TimeSelectProps {
  name: TimeFieldName;
  label: string;
  disabled: boolean;
}

function TimeSelect({ name, label, disabled }: Readonly<TimeSelectProps>) {
  const { control } = useFormContext<ClinicSettingsSchema>();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Select
          value={field.value ?? ""}
          onValueChange={(next) => {
            if (next) field.onChange(next);
          }}
          disabled={disabled}
        >
          <SelectTrigger ref={field.ref} onBlur={field.onBlur} aria-label={label}>
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {TIME_OPTIONS.map((time) => (
              <SelectItem key={time} value={time}>
                {time}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  );
}

interface BusinessHourRowProps {
  index: number;
  label: string;
  disabled: boolean;
}

export function BusinessHourRow({ index, label, disabled }: Readonly<BusinessHourRowProps>) {
  const { control, watch, setValue, getValues, formState } =
    useFormContext<ClinicSettingsSchema>();

  const isOpen = watch(`business_hours.${index}.is_open`);
  const openingTime = watch(`business_hours.${index}.opening_time`);
  const closingTime = watch(`business_hours.${index}.closing_time`);
  const errors = formState.errors.business_hours?.[index];

  const canCopy = Boolean(isOpen && openingTime && closingTime);

  function copyToBusinessWeekdays() {
    if (!canCopy) return;

    copyTargets(getValues("business_hours"), index).forEach((target) => {
      setValue(`business_hours.${target}.opening_time`, openingTime, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setValue(`business_hours.${target}.closing_time`, closingTime, {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 border-b border-neutral-200 pb-3 last:border-0 sm:items-start",
        HOURS_GRID_CLASS,
      )}
    >
      <div className="flex items-center gap-2 sm:h-10">
        <Controller
          control={control}
          name={`business_hours.${index}.is_open`}
          render={({ field }) => (
            <Checkbox
              id={`business_hours.${index}.is_open`}
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
        <Label htmlFor={`business_hours.${index}.is_open`}>{label}</Label>
      </div>

      <div className="space-y-1">
        <span aria-hidden="true" className={MOBILE_COLUMN_LABEL_CLASS}>
          Abertura
        </span>
        <TimeSelect
          name={`business_hours.${index}.opening_time`}
          label={`Abertura de ${label}`}
          disabled={disabled || !isOpen}
        />
        {errors?.opening_time && (
          <p className="text-body-sm text-danger-fg">{errors.opening_time.message}</p>
        )}
      </div>

      <div className="space-y-1">
        <span aria-hidden="true" className={MOBILE_COLUMN_LABEL_CLASS}>
          Fechamento
        </span>
        <TimeSelect
          name={`business_hours.${index}.closing_time`}
          label={`Fechamento de ${label}`}
          disabled={disabled || !isOpen}
        />
        {errors?.closing_time && (
          <p className="text-body-sm text-danger-fg">{errors.closing_time.message}</p>
        )}
      </div>

      <div className="sm:h-10 sm:pt-0.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!canCopy}
          onClick={copyToBusinessWeekdays}
          aria-label={`Copiar o horário de ${label} para segunda a sexta`}
        >
          Copiar para seg–sex
        </Button>
      </div>
    </div>
  );
}

"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Button, Checkbox, Label } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import { copyTargets } from "../lib/businessHours";
import { HOURS_GRID_CLASS, MOBILE_COLUMN_LABEL_CLASS, SELECT_CLASS } from "../lib/styles";
import type { ClinicSettingsSchema } from "../schemas";

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hours = String(Math.floor(i / 2)).padStart(2, "0");
  const minutes = i % 2 === 0 ? "00" : "30";
  return `${hours}:${minutes}`;
});

interface BusinessHourRowProps {
  index: number;
  label: string;
}

export function BusinessHourRow({ index, label }: Readonly<BusinessHourRowProps>) {
  const { control, register, watch, setValue, getValues, formState } =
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
        "grid grid-cols-1 gap-3 border-b border-border pb-3 last:border-0 sm:items-start",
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
        <select
          aria-label={`Abertura de ${label}`}
          className={SELECT_CLASS}
          disabled={!isOpen}
          {...register(`business_hours.${index}.opening_time`)}
        >
          {TIME_OPTIONS.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
        {errors?.opening_time && (
          <p className="text-sm text-destructive">{errors.opening_time.message}</p>
        )}
      </div>

      <div className="space-y-1">
        <span aria-hidden="true" className={MOBILE_COLUMN_LABEL_CLASS}>
          Fechamento
        </span>
        <select
          aria-label={`Fechamento de ${label}`}
          className={SELECT_CLASS}
          disabled={!isOpen}
          {...register(`business_hours.${index}.closing_time`)}
        >
          {TIME_OPTIONS.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
        {errors?.closing_time && (
          <p className="text-sm text-destructive">{errors.closing_time.message}</p>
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

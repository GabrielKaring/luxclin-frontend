"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Checkbox, Label } from "@/shared/ui";
import { SELECT_CLASS } from "../lib/styles";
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

export function BusinessHourRow({ index, label }: BusinessHourRowProps) {
  const { control, register, watch, formState } = useFormContext<ClinicSettingsSchema>();

  const isOpen = watch(`business_hours.${index}.is_open`);
  const errors = formState.errors.business_hours?.[index];

  return (
    <div className="grid grid-cols-1 gap-3 border-b border-border pb-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-start">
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
    </div>
  );
}

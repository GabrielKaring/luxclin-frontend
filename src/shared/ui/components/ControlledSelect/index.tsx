"use client";

import { useId } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Label } from "../../primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../primitives/select";

interface Option {
  value: string;
  label: string;
}

interface ControlledSelectProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  placeholder?: string;
  options: Option[];
  error?: string;
  disabled?: boolean;
  hint?: string;
  fallbackLabel?: string;
  emptyLabel?: string;
}

const EMPTY_VALUE = "__none__";

function withFallback(options: Option[], value: string | undefined, label?: string): Option[] {
  if (!value || !label || options.some((o) => o.value === value)) return options;
  return [...options, { value, label }];
}

export function ControlledSelect<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  options,
  error,
  disabled,
  hint,
  fallbackLabel,
  emptyLabel,
}: Readonly<ControlledSelectProps<T>>) {
  const fieldId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select
            value={emptyLabel && !field.value ? EMPTY_VALUE : (field.value ?? "")}
            onValueChange={(next) => {
              if (next) field.onChange(next === EMPTY_VALUE ? "" : next);
            }}
            disabled={disabled}
          >
            <SelectTrigger id={fieldId}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {emptyLabel && <SelectItem value={EMPTY_VALUE}>{emptyLabel}</SelectItem>}
              {withFallback(options, field.value, fallbackLabel).map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {hint && !error && <p className="text-body-sm text-neutral-600">{hint}</p>}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </div>
  );
}

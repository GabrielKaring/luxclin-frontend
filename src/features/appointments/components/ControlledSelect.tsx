"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

interface Option {
  value: string;
  label: string;
}

interface ControlledSelectProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  placeholder: string;
  options: Option[];
  error?: string;
  disabled?: boolean;
  hint?: string;
}

/** Select integrado ao React Hook Form via Controller (valida on-change). */
export function ControlledSelect<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  options,
  error,
  disabled,
  hint,
}: ControlledSelectProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value ?? ""} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger><SelectValue placeholder={placeholder} /></SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {hint && !error && <p className="text-xs text-neutral-600">{hint}</p>}
      {error && <p className="text-xs text-danger-fg">{error}</p>}
    </div>
  );
}

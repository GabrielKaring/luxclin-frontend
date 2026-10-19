"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { PaginatedPicker, type PaginatedPickerProps } from "./PaginatedPicker";

export { PaginatedPicker } from "./PaginatedPicker";
export type {
  PaginatedPickerProps,
  PaginatedSelectMessages,
  PaginatedSelectSource,
  SelectOption,
} from "./PaginatedPicker";

interface PaginatedSelectProps<T extends FieldValues>
  extends Omit<
    PaginatedPickerProps,
    "value" | "onChange" | "hideLabel" | "floating" | "className" | "triggerRef"
  > {
  control: Control<T>;
  name: Path<T>;
}

export function PaginatedSelect<T extends FieldValues>({
  control,
  name,
  ...picker
}: Readonly<PaginatedSelectProps<T>>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <PaginatedPicker
          {...picker}
          value={field.value}
          onChange={field.onChange}
          triggerRef={field.ref}
        />
      )}
    />
  );
}

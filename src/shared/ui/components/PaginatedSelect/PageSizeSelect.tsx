"use client";

import { useId } from "react";
import { NativeSelect } from "../NativeSelect";

const PAGE_SIZES = [10, 25, 50, 100];

interface PageSizeSelectProps {
  value: number;
  onChange: (perPage: number) => void;
}

export function PageSizeSelect({ value, onChange }: Readonly<PageSizeSelectProps>) {
  const fieldId = useId();

  return (
    <div className="flex items-center justify-end gap-2">
      <label htmlFor={fieldId} className="text-caption">
        Itens por página
      </label>
      <NativeSelect
        id={fieldId}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-8 w-20 py-1"
      >
        {PAGE_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

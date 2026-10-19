"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Checkbox } from "./checkbox";

interface LuxCheckboxGroupOption {
  id: string;
  name: string;
}

interface LuxCheckboxGroupProps<T extends LuxCheckboxGroupOption> {
  legend: string;
  options: readonly T[];
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  optionHint?: (option: T) => string | undefined;
  listClassName?: string;
  status?: ReactNode;
  error?: string;
}

export function LuxCheckboxGroup<T extends LuxCheckboxGroupOption>({
  legend,
  options,
  selected,
  onChange,
  optionHint,
  listClassName,
  status,
  error,
}: Readonly<LuxCheckboxGroupProps<T>>) {
  function toggle(id: string, checked: boolean) {
    onChange(checked ? [...selected, id] : selected.filter((current) => current !== id));
  }

  return (
    <fieldset className="space-y-1">
      <legend className="text-caption">{legend}</legend>
      {status}
      {options.length > 0 && (
        <div
          className={cn(
            "space-y-2 overflow-y-auto rounded-md border border-neutral-200 p-3",
            listClassName,
          )}
        >
          {options.map((option) => {
            const hint = optionHint?.(option);

            return (
              <label key={option.id} className="flex items-center gap-3">
                <Checkbox
                  checked={selected.includes(option.id)}
                  onCheckedChange={(checked) => toggle(option.id, checked === true)}
                />
                <span className="text-body-sm">
                  {option.name}
                  {hint && <span className="text-neutral-600"> ({hint})</span>}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </fieldset>
  );
}

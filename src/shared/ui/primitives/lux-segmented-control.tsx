"use client";

import { cn } from "@/shared/lib/utils";
import { PILL_ITEM, PILL_LIST } from "./tabs";

interface LuxSegmentedOption<TValue extends string> {
  value: TValue;
  label: string;
}

interface LuxSegmentedControlProps<TValue extends string> {
  label: string;
  value: TValue;
  options: readonly LuxSegmentedOption<TValue>[];
  onValueChange: (value: TValue) => void;
}

export function LuxSegmentedControl<TValue extends string>({
  label,
  value,
  options,
  onValueChange,
}: Readonly<LuxSegmentedControlProps<TValue>>) {
  return (
    <fieldset aria-label={label} className={cn(PILL_LIST, "min-w-0")}>
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            data-state={selected ? "active" : "inactive"}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "whitespace-nowrap text-body-sm font-medium text-neutral-600 transition-[color,background-color,box-shadow] duration-(--dur-fast) hover:text-neutral-800",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              PILL_ITEM,
            )}
          >
            {option.label}
          </button>
        );
      })}
    </fieldset>
  );
}

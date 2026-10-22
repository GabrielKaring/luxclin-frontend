"use client";

import { cn } from "@/shared/lib/utils";

interface ListOption {
  value: string;
  label: string;
}

interface OptionListProps {
  label: string;
  options: ListOption[];
  selectedValue: string | undefined;
  onSelect: (option: ListOption) => void;
}

export function OptionList({ label, options, selectedValue, onSelect }: Readonly<OptionListProps>) {
  return (
    <ul aria-label={label} className="max-h-64 overflow-y-auto py-1">
      {options.map((option) => {
        const selected = option.value === selectedValue;

        return (
          <li key={option.value}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(option)}
              className={cn(
                "w-full rounded-sm px-3 py-2 text-left text-body-sm text-neutral-800 transition-colors hover:bg-primary-50 pointer-coarse:min-h-11",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                selected && "bg-primary-50 font-semibold text-primary-800",
              )}
            >
              {option.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

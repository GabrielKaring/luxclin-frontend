"use client";

import { Checkbox } from "@/shared/ui";
import type { LookupOption } from "@/shared/api/lookups";

interface Props {
  legend: string;
  emptyMessage: string;
  options: LookupOption[];
  selected: string[];
  onToggle: (ids: string[]) => void;
}

export function ProcedureLinkPicker({
  legend,
  emptyMessage,
  options,
  selected,
  onToggle,
}: Readonly<Props>) {
  function toggle(id: string, checked: boolean) {
    onToggle(checked ? [...selected, id] : selected.filter((current) => current !== id));
  }

  return (
    <fieldset className="space-y-1">
      <legend className="text-caption">{legend}</legend>
      {options.length === 0 ? (
        <p className="text-body-sm text-neutral-600">{emptyMessage}</p>
      ) : (
        <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border border-neutral-200 p-3">
          {options.map((option) => (
            <label key={option.id} className="flex items-center gap-3">
              <Checkbox
                checked={selected.includes(option.id)}
                onCheckedChange={(checked) => toggle(option.id, checked === true)}
              />
              <span className="text-body-sm">{option.name}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

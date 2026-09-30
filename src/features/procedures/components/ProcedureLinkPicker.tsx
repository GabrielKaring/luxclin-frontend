"use client";

import { LuxCheckboxGroup } from "@/shared/ui";
import type { LookupOption } from "@/shared/api/lookups";

interface Props {
  legend: string;
  emptyMessage: string;
  options: LookupOption[];
  linked: LookupOption[];
  catalogLoaded: boolean;
  selected: string[];
  onToggle: (ids: string[]) => void;
}

export function ProcedureLinkPicker({
  legend,
  emptyMessage,
  options,
  linked,
  catalogLoaded,
  selected,
  onToggle,
}: Readonly<Props>) {
  const retired = catalogLoaded
    ? linked.filter((item) => !options.some((option) => option.id === item.id))
    : [];
  const visible = catalogLoaded ? [...options, ...retired] : linked;
  const retiredIds = new Set(retired.map((item) => item.id));

  return (
    <LuxCheckboxGroup
      legend={legend}
      options={visible}
      selected={selected}
      onChange={onToggle}
      listClassName="max-h-40"
      status={
        visible.length === 0 &&
        catalogLoaded && <p className="text-body-sm text-neutral-600">{emptyMessage}</p>
      }
      optionSuffix={(option) =>
        retiredIds.has(option.id) && <span className="text-neutral-600"> (fora do catálogo)</span>
      }
    />
  );
}

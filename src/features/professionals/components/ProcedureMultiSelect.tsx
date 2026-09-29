"use client";

import { Checkbox, LuxRetryButton, LuxSkeleton } from "@/shared/ui";
import type { LookupOption } from "@/shared/api/lookups";

interface ProcedureMultiSelectProps {
  options: readonly LookupOption[] | undefined;
  loadFailed: boolean;
  isRetrying: boolean;
  onRetry: () => void;
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  error?: string;
}

export function ProcedureMultiSelect({
  options,
  loadFailed,
  isRetrying,
  onRetry,
  selected,
  onChange,
  error,
}: Readonly<ProcedureMultiSelectProps>) {
  function toggle(id: string, checked: boolean) {
    onChange(checked ? [...selected, id] : selected.filter((current) => current !== id));
  }

  return (
    <fieldset className="space-y-1">
      <legend className="text-caption">Procedimentos que realiza</legend>
      {loadFailed && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body-sm text-danger-fg">Não foi possível carregar os procedimentos.</p>
          <LuxRetryButton size="sm" isFetching={isRetrying} onRetry={onRetry} />
        </div>
      )}
      {!loadFailed && !options && <LuxSkeleton className="h-20 w-full" />}
      {options?.length === 0 && (
        <p className="text-body-sm text-neutral-600">Nenhum procedimento ativo cadastrado.</p>
      )}
      {options && options.length > 0 && (
        <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border border-neutral-200 p-3">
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
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </fieldset>
  );
}

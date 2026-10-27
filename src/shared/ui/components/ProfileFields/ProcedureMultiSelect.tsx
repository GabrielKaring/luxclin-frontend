"use client";

import type { LookupOption } from "@/shared/api/lookups";
import { LuxCheckboxGroup } from "../../primitives/lux-checkbox-group";
import { LuxRetryButton } from "../../primitives/lux-load-failed";
import { LuxSkeleton } from "../../primitives/lux-skeleton";

interface ProcedureMultiSelectProps {
  options: readonly LookupOption[] | undefined;
  loadFailed: boolean;
  isRetrying: boolean;
  onRetry: () => void;
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  error?: string;
}

const NO_OPTIONS: readonly LookupOption[] = [];

export function ProcedureMultiSelect({
  options,
  loadFailed,
  isRetrying,
  onRetry,
  selected,
  onChange,
  error,
}: Readonly<ProcedureMultiSelectProps>) {
  return (
    <LuxCheckboxGroup
      legend="Procedimentos que realiza"
      options={options ?? NO_OPTIONS}
      selected={selected}
      onChange={onChange}
      listClassName="max-h-48"
      error={error}
      status={
        <>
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
        </>
      }
    />
  );
}

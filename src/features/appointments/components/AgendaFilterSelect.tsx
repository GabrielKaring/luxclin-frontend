"use client";

import {
  LuxRetryButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { filterChipClass, filterChipLabel, filterChipSuffix } from "./filterChip";

const ALL = "all";

interface Option {
  id: string;
  name: string;
}

export interface FilterOptionsQuery {
  data: Option[] | undefined;
  error: unknown;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

interface FilterMessages {
  loading: string;
  error: string;
  empty: string;
}

interface AgendaFilterSelectProps {
  label: string;
  placeholder: string;
  value: string;
  allLabel: string;
  options: FilterOptionsQuery;
  messages: FilterMessages;
  count?: number;
  onChange: (value: string) => void;
}

export function AgendaFilterSelect({
  label,
  placeholder,
  value,
  allLabel,
  options: { data, isPending, isError, isFetching, refetch },
  messages,
  count,
  onChange,
}: Readonly<AgendaFilterSelectProps>) {
  if (isError && !data) {
    return (
      <div className="flex items-center gap-2">
        <p role="alert" className="text-body-sm text-danger-fg">
          {messages.error}
        </p>
        <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
      </div>
    );
  }

  const options = data ?? [];
  const suffix = count !== undefined && <span aria-hidden>{filterChipSuffix(count)}</span>;
  const selected = options.find((option) => option.id === value);

  return (
    <Select value={value} disabled={isPending} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger className={filterChipClass(value !== "")} aria-label={filterChipLabel(label, count)}>
        <SelectValue
          placeholder={
            isPending ? (
              messages.loading
            ) : (
              <>
                {placeholder}
                {suffix}
              </>
            )
          }
        >
          {selected?.name ?? ""}
          {suffix}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.length === 0 && (
          <p className="px-2 py-1.5 text-body-sm text-neutral-600">{messages.empty}</p>
        )}
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

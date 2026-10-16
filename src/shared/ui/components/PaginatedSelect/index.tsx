"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { PaginationMeta } from "@/shared/types/client";
import { Input } from "../../primitives/input";
import { Label } from "../../primitives/label";
import { LuxPagination } from "../../primitives/lux-pagination";
import { LuxRetryButton } from "../../primitives/lux-load-failed";
import { OptionList } from "./OptionList";
import { PageSizeSelect } from "./PageSizeSelect";

export interface SelectOption {
  value: string;
  label: string;
}

export interface PaginatedSelectSource {
  options: SelectOption[] | undefined;
  meta: PaginationMeta | undefined;
  search: string;
  term: string;
  perPage: number;
  onSearchChange: (search: string) => void;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
}

export interface PaginatedSelectMessages {
  searchLabel: string;
  itemLabel: string;
  loading: string;
  error: string;
  empty: string;
  noResults: string;
}

interface PaginatedSelectProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  placeholder: string;
  source: PaginatedSelectSource;
  messages: PaginatedSelectMessages;
  selectedLabel?: string;
  error?: string;
  disabled?: boolean;
  hint?: string;
}

function sourceStatus(source: PaginatedSelectSource, messages: PaginatedSelectMessages): string {
  if (source.isLoading) return messages.loading;
  if (source.isError) return messages.error;
  if (source.meta?.total !== 0) return "";
  return source.term ? messages.noResults : messages.empty;
}

function labelFor(
  value: string | undefined,
  options: SelectOption[] | undefined,
  picked: SelectOption | null,
  selectedLabel: string | undefined,
): string | undefined {
  if (!value) return undefined;
  const listed = options?.find((option) => option.value === value)?.label;
  if (listed) return listed;
  return picked?.value === value ? picked.label : selectedLabel;
}

export function PaginatedSelect<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  source,
  messages,
  selectedLabel,
  error,
  disabled,
  hint,
}: Readonly<PaginatedSelectProps<T>>) {
  const fieldId = useId();
  const panelId = `${fieldId}-panel`;
  const statusId = `${fieldId}-status`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<SelectOption | null>(null);
  const expanded = open && !disabled;
  const status = sourceStatus(source, messages);
  const options = source.isError ? [] : (source.options ?? []);
  const listLabel = label.replace(/\s*\*\s*$/, "");

  useEffect(() => {
    if (expanded) searchRef.current?.focus();
  }, [expanded]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handlePanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") close();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Controller
        control={control}
        name={name}
        render={({ field }) => {
          const current = labelFor(field.value, source.options, picked, selectedLabel);

          return (
            <>
              <button
                ref={triggerRef}
                id={fieldId}
                type="button"
                aria-expanded={expanded}
                aria-controls={expanded ? panelId : undefined}
                disabled={disabled}
                onClick={() => setOpen((value) => !value)}
                className={cn(
                  "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-left text-sm ring-offset-background",
                  "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                  !current && "text-muted-foreground",
                )}
              >
                <span className="line-clamp-1">{current ?? placeholder}</span>
                <ChevronDown aria-hidden className="size-4 shrink-0 opacity-50" />
              </button>

              {expanded && (
                <div
                  id={panelId}
                  data-dismissable-panel=""
                  onKeyDown={handlePanelKeyDown}
                  className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-card p-2"
                >
                  <Input
                    ref={searchRef}
                    type="search"
                    aria-label={messages.searchLabel}
                    aria-describedby={statusId}
                    value={source.search}
                    placeholder={messages.searchLabel}
                    autoComplete="off"
                    maxLength={255}
                    onChange={(event) => source.onSearchChange(event.target.value)}
                  />

                  <output
                    id={statusId}
                    aria-live="polite"
                    className={cn("block text-caption", source.isError && "text-danger-fg", !status && "sr-only")}
                  >
                    {status}
                  </output>

                  {source.isError && (
                    <div>
                      <LuxRetryButton size="sm" onRetry={source.onRetry} isFetching={source.isFetching} />
                    </div>
                  )}

                  {options.length > 0 && (
                    <OptionList
                      label={listLabel}
                      options={options}
                      selectedValue={field.value}
                      onSelect={(option) => {
                        setPicked(option);
                        field.onChange(option.value);
                        close();
                      }}
                    />
                  )}

                  {source.meta && source.meta.total > 0 && !source.isError && (
                    <LuxPagination
                      page={source.meta.current_page}
                      lastPage={source.meta.last_page}
                      perPage={source.meta.per_page}
                      total={source.meta.total}
                      itemLabel={messages.itemLabel}
                      busy={source.isFetching}
                      onPageChange={source.onPageChange}
                    />
                  )}

                  {options.length > 0 && (
                    <PageSizeSelect value={source.perPage} onChange={source.onPerPageChange} />
                  )}
                </div>
              )}
            </>
          );
        }}
      />
      {hint && !error && <p className="text-body-sm text-neutral-600">{hint}</p>}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </div>
  );
}

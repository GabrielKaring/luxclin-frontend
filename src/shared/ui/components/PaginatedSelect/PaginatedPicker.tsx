"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Input } from "../../primitives/input";
import { Label } from "../../primitives/label";
import { LuxPagination } from "../../primitives/lux-pagination";
import { LuxRetryButton } from "../../primitives/lux-load-failed";
import { OptionList } from "./OptionList";
import { PageSizeSelect } from "./PageSizeSelect";
import {
  labelFor,
  sourceStatus,
  type PaginatedSelectMessages,
  type PaginatedSelectSource,
  type SelectOption,
} from "./source";

export type { PaginatedSelectMessages, PaginatedSelectSource, SelectOption } from "./source";

export interface PaginatedPickerProps {
  value: string | undefined;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  source: PaginatedSelectSource;
  messages: PaginatedSelectMessages;
  selectedLabel?: string;
  emptyLabel?: string;
  error?: string;
  disabled?: boolean;
  hint?: string;
  hideLabel?: boolean;
  floating?: boolean;
  className?: string;
  triggerClassName?: string;
  triggerSuffix?: string;
  triggerRef?: (element: HTMLButtonElement | null) => void;
}

function withoutRequiredMark(label: string): string {
  const trimmed = label.trimEnd();
  return trimmed.endsWith("*") ? trimmed.slice(0, -1).trimEnd() : trimmed;
}

export function PaginatedPicker({
  value,
  onChange,
  label,
  placeholder,
  source,
  messages,
  selectedLabel,
  emptyLabel,
  error,
  disabled,
  hint,
  hideLabel,
  floating,
  className,
  triggerClassName,
  triggerSuffix,
  triggerRef: externalTriggerRef,
}: Readonly<PaginatedPickerProps>) {
  const fieldId = useId();
  const panelId = `${fieldId}-panel`;
  const statusId = `${fieldId}-status`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<SelectOption | null>(null);
  const expanded = open && !disabled;
  const status = sourceStatus(source, messages);
  const options = source.isError ? [] : (source.options ?? []);
  const listed = emptyLabel ? [{ value: "", label: emptyLabel }, ...options] : options;
  const listLabel = withoutRequiredMark(label);
  const current = labelFor(value, source.options, picked, selectedLabel);

  useEffect(() => {
    if (expanded) searchRef.current?.focus();
  }, [expanded]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!expanded || !panel) return;

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    panel.addEventListener("keydown", handleKeyDown);
    return () => panel.removeEventListener("keydown", handleKeyDown);
  }, [expanded]);

  useEffect(() => {
    if (!expanded || !floating) return;

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    function handleFocusOut(event: FocusEvent) {
      const next = event.relatedTarget;
      if (next instanceof Node && !rootRef.current?.contains(next)) setOpen(false);
    }

    const root = rootRef.current;
    document.addEventListener("pointerdown", handlePointerDown);
    root?.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      root?.removeEventListener("focusout", handleFocusOut);
    };
  }, [expanded, floating]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function setTriggerRef(element: HTMLButtonElement | null) {
    triggerRef.current = element;
    externalTriggerRef?.(element);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.preventDefault();
  }

  return (
    <div
      ref={rootRef}
      className={cn("flex flex-col gap-1.5", floating && "relative", className)}
    >
      <Label htmlFor={fieldId} className={cn(hideLabel && "sr-only")}>
        {label}
      </Label>
      <button
        ref={setTriggerRef}
        id={fieldId}
        type="button"
        aria-expanded={expanded}
        aria-controls={expanded ? panelId : undefined}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-control border border-input bg-background px-3 py-2 text-left text-sm ring-offset-background pointer-coarse:min-h-11 pointer-coarse:text-base",
          "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          !current && "text-muted-foreground",
          triggerClassName,
        )}
      >
        <span className="line-clamp-1">
          {current ?? placeholder}
          {triggerSuffix && <span aria-hidden>{triggerSuffix}</span>}
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 opacity-50" />
      </button>

      {expanded && (
        <div
          ref={panelRef}
          id={panelId}
          data-dismissable-panel=""
          className={cn(
            "flex flex-col gap-2 rounded-md border border-neutral-200 bg-card p-2",
            floating && "absolute left-0 top-full z-50 mt-1 w-full max-w-[calc(100vw-2rem)] shadow-md sm:w-72",
          )}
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
            onKeyDown={handleSearchKeyDown}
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

          {listed.length > 0 && (
            <OptionList
              label={listLabel}
              options={listed}
              selectedValue={value ?? ""}
              onSelect={(option) => {
                setPicked(option);
                onChange(option.value);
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

      {hint && !error && <p className="text-body-sm text-neutral-600">{hint}</p>}
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
    </div>
  );
}

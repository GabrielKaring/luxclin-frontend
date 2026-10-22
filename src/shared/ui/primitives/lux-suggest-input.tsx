"use client";

import * as React from "react";
import { cn } from "@/shared/lib/utils";
import { Input, type InputProps } from "./input";

export interface LuxSuggestInputProps extends Omit<InputProps, "value" | "onChange" | "onSelect"> {
  value: string;
  onValueChange: (value: string) => void;
  suggestions: readonly string[];
  onSuggestionSelect?: (suggestion: string) => void;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function LuxSuggestInput({
  value,
  onValueChange,
  suggestions,
  onSuggestionSelect,
  disabled,
  className,
  onKeyDown,
  onBlur,
  onFocus,
  id,
  ...props
}: Readonly<LuxSuggestInputProps>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const generatedId = React.useId();

  const fieldId = id ?? generatedId;
  const listId = `${fieldId}-suggestions`;

  const matches = React.useMemo(() => {
    const term = normalize(value.trim());
    if (!term) return suggestions;
    return suggestions.filter((item) => normalize(item).includes(term));
  }, [suggestions, value]);

  const visible = open && !disabled && matches.length > 0;
  const activeOption = activeIndex >= 0 && activeIndex < matches.length ? matches[activeIndex] : null;

  function choose(suggestion: string) {
    onValueChange(suggestion);
    onSuggestionSelect?.(suggestion);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (visible && event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % matches.length);
      return;
    }
    if (visible && event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? matches.length - 1 : current - 1));
      return;
    }
    if (event.key === "Enter") {
      if (visible && activeOption) {
        event.preventDefault();
        choose(activeOption);
        return;
      }
      setOpen(false);
      setActiveIndex(-1);
    }
    onKeyDown?.(event);
  }

  return (
    <div className="relative w-full">
      <Input
        {...props}
        id={fieldId}
        value={value}
        disabled={disabled}
        className={className}
        role="combobox"
        aria-expanded={visible}
        aria-controls={visible ? listId : undefined}
        aria-activedescendant={activeOption ? `${listId}-${activeIndex}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        onChange={(event) => {
          onValueChange(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={(event) => {
          setOpen(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setOpen(false);
          setActiveIndex(-1);
          onBlur?.(event);
        }}
        onKeyDown={handleKeyDown}
      />

      <ul
        id={listId}
        role="listbox"
        hidden={!visible}
        className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-neutral-200 bg-white py-1 shadow-md"
      >
        {matches.map((suggestion, index) => (
          <li
            key={suggestion}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            className={cn(
              "cursor-pointer px-3 py-1.5 text-caption hover:bg-primary-50 pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center",
              index === activeIndex && "bg-primary-50"
            )}
            onPointerDown={(event) => {
              event.preventDefault();
              choose(suggestion);
            }}
          >
            {suggestion}
          </li>
        ))}
      </ul>
    </div>
  );
}

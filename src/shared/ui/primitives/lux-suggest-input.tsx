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

/**
 * Entrada de texto livre com sugestões filtradas pelo que já foi digitado.
 * O valor nunca é restrito à lista — as sugestões só encurtam a digitação.
 *
 * Escape não é tratado aqui: dentro de um drawer o Radix captura a tecla no
 * document antes de qualquer handler local, e fingir o contrário mentiria.
 */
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
  // As sugestões podem encolher enquanto a lista está aberta (refetch da query).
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
    // Enter sem sugestão destacada não é interceptado: o texto livre é do consumidor.
    if (visible && event.key === "Enter" && activeOption) {
      event.preventDefault();
      choose(activeOption);
      return;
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

      {visible && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-neutral-200 bg-white py-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900"
        >
          {matches.map((suggestion, index) => (
            <li
              key={suggestion}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={cn(
                "cursor-pointer px-3 py-1.5 text-caption text-neutral-700 hover:bg-primary-50 dark:text-neutral-200 dark:hover:bg-neutral-800",
                index === activeIndex && "bg-primary-50 dark:bg-neutral-800"
              )}
              // Segura o foco no input: o blur desmontaria a lista antes do clique
              // chegar. A seleção fica no click, que não dispara se o gesto virou scroll.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(suggestion)}
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

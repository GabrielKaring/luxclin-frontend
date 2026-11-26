"use client";

import { useId, useState, type FocusEvent } from "react";
import { Search } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Input } from "../../primitives/input";
import { Label } from "../../primitives/label";

interface ClientSearchOption {
  id: string;
  name: string;
}

interface LuxClientSearchProps {
  search: string;
  onSearchChange: (search: string) => void;
  term: string;
  results: readonly ClientSearchOption[] | undefined;
  isSearching: boolean;
  isError: boolean;
  onSelect: (client: ClientSearchOption) => void;
  selectedId?: string | null;
  label?: string;
  placeholder?: string;
}

function searchStatus(
  open: boolean,
  isSearching: boolean,
  isError: boolean,
  count: number | undefined,
): string {
  if (!open) return "";
  if (isSearching) return "Buscando pacientes…";
  if (isError) return "Não foi possível buscar pacientes. Tente novamente.";
  if (count === 0) return "Nenhum paciente encontrado.";
  if (count === 1) return "1 paciente encontrado.";
  return count === undefined ? "" : `${count} pacientes encontrados.`;
}

export function LuxClientSearch({
  search,
  onSearchChange,
  term,
  results,
  isSearching,
  isError,
  onSelect,
  selectedId,
  label = "Buscar paciente",
  placeholder = "Digite o nome do paciente",
}: Readonly<LuxClientSearchProps>) {
  const fieldId = useId();
  const statusId = `${fieldId}-status`;
  const [focused, setFocused] = useState(false);
  const open = Boolean(term) || focused;
  const status = searchStatus(open, isSearching, isError, results?.length);
  const options = open && !isSearching && !isError ? (results ?? []) : [];

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (!(next instanceof Node && event.currentTarget.contains(next))) setFocused(false);
  }

  return (
    <div className="flex flex-col gap-1.5" onFocus={() => setFocused(true)} onBlur={handleBlur}>
      <Label htmlFor={fieldId}>{label}</Label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-500"
        />
        <Input
          id={fieldId}
          type="search"
          value={search}
          placeholder={placeholder}
          autoComplete="off"
          aria-describedby={statusId}
          onChange={(event) => onSearchChange(event.target.value)}
          className="pl-9"
        />
      </div>

      <output
        id={statusId}
        className={cn("block text-caption", isError && "text-danger-fg", !status && "sr-only")}
      >
        {status}
      </output>

      {options.length > 0 && (
        <ul
          aria-label="Pacientes encontrados"
          className="max-h-64 overflow-y-auto rounded-md border border-neutral-200 bg-card py-1"
        >
          {options.map((client) => {
            const selected = client.id === selectedId;

            return (
              <li key={client.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelect(client)}
                  className={cn(
                    "w-full px-3 py-2 text-left text-body-sm text-neutral-800 transition-colors hover:bg-primary-50 pointer-coarse:min-h-11",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    selected && "bg-primary-50 font-semibold text-primary-800",
                  )}
                >
                  {client.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

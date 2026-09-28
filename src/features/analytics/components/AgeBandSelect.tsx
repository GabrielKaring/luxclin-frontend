"use client";

import { useId } from "react";
import type { AgeBand } from "@/shared/types/analytics";
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui";

interface AgeBandSelectProps {
  bands: readonly AgeBand[];
  value: AgeBand | null;
  onValueChange: (band: AgeBand) => void;
  disabled?: boolean;
}

export function AgeBandSelect({
  bands,
  value,
  onValueChange,
  disabled,
}: Readonly<AgeBandSelectProps>) {
  const fieldId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>Faixa etária</Label>
      <Select value={value ?? ""} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger id={fieldId} className="w-full sm:w-56">
          <SelectValue placeholder="Selecione uma faixa" />
        </SelectTrigger>
        <SelectContent>
          {bands.map((band) => (
            <SelectItem key={band} value={band}>
              {band} anos
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

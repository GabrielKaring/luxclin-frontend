"use client";

import { useId } from "react";
import type { AgeBand } from "@/shared/types/analytics";
import {
  Label,
  LuxSkeleton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

export function AgeBandSelectSkeleton() {
  return (
    <output className="flex flex-col gap-1.5">
      <span className="sr-only">Carregando as faixas etárias</span>
      <LuxSkeleton className="h-4 w-24" />
      <LuxSkeleton className="h-10 w-full sm:w-56" />
    </output>
  );
}

interface AgeBandSelectProps {
  bands: readonly AgeBand[];
  value: AgeBand | null;
  onValueChange: (band: AgeBand) => void;
}

export function AgeBandSelect({ bands, value, onValueChange }: Readonly<AgeBandSelectProps>) {
  const fieldId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>Faixa etária</Label>
      <Select value={value ?? ""} onValueChange={onValueChange}>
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

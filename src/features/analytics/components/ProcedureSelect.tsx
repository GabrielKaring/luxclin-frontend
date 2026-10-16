"use client";

import { useId } from "react";
import type { LookupOption } from "@/shared/api/lookups";
import {
  Label,
  LuxSkeleton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

export function ProcedureSelectSkeleton() {
  return (
    <output className="flex flex-col gap-1.5">
      <span className="sr-only">Carregando os procedimentos</span>
      <LuxSkeleton className="h-4 w-24" />
      <LuxSkeleton className="h-10 w-full sm:w-72" />
    </output>
  );
}

interface ProcedureSelectProps {
  procedures: readonly LookupOption[];
  value: string | null;
  onValueChange: (procedureId: string) => void;
}

export function ProcedureSelect({
  procedures,
  value,
  onValueChange,
}: Readonly<ProcedureSelectProps>) {
  const fieldId = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>Procedimento</Label>
      <Select value={value ?? ""} onValueChange={onValueChange}>
        <SelectTrigger id={fieldId} className="w-full sm:w-72">
          <SelectValue placeholder="Selecione um procedimento" />
        </SelectTrigger>
        <SelectContent>
          {procedures.map((procedure) => (
            <SelectItem key={procedure.id} value={procedure.id}>
              {procedure.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

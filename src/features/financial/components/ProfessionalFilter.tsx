"use client";

import { useEffect } from "react";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui";

const ALL = "all";

interface ProfessionalFilterProps {
  value: string;
  onChange: (professionalId: string) => void;
}

export function ProfessionalFilter({ value, onChange }: Readonly<ProfessionalFilterProps>) {
  const { data: professionals, isPending, isError } = useProfessionalOptions();

  const unavailable = isError && !professionals?.length;

  const orphaned = Boolean(value) && !!professionals && !professionals.some((p) => p.id === value);

  useEffect(() => {
    if ((unavailable || orphaned) && value) onChange("");
  }, [unavailable, orphaned, value, onChange]);

  if (unavailable) return null;

  return (
    <Select
      value={value || ALL}
      onValueChange={(selected) => onChange(selected === ALL ? "" : selected)}
      disabled={isPending}
    >
      <SelectTrigger className="w-full sm:w-56" aria-label="Filtrar por profissional">
        <SelectValue placeholder="Todos os profissionais" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>Todos os profissionais</SelectItem>
        {professionals?.map((professional) => (
          <SelectItem key={professional.id} value={professional.id}>
            {professional.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

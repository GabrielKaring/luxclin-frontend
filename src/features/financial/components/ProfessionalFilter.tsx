"use client";

import { useEffect } from "react";
import { useProfessionalOptions } from "@/shared/api/lookups";
import {
  LuxRetryButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";

const ALL = "all";

interface ProfessionalFilterProps {
  value: string;
  onChange: (professionalId: string) => void;
}

export function ProfessionalFilter({ value, onChange }: Readonly<ProfessionalFilterProps>) {
  const {
    data: professionals,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useProfessionalOptions();

  const unavailable = isError && !professionals?.length;

  const orphaned = Boolean(value) && !!professionals && !professionals.some((p) => p.id === value);

  useEffect(() => {
    if ((unavailable || orphaned) && value) onChange("");
  }, [unavailable, orphaned, value, onChange]);

  if (unavailable) {
    return (
      <div className="flex items-center gap-2">
        <p role="alert" className="text-body-sm text-danger-fg">
          Erro ao carregar os profissionais.
        </p>
        <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
      </div>
    );
  }

  return (
    <Select
      value={value || ALL}
      onValueChange={(selected) => onChange(selected === ALL ? "" : selected)}
      disabled={isPending}
    >
      <SelectTrigger className="w-full sm:w-56" aria-label="Filtrar por profissional">
        <SelectValue placeholder="Todos os profissionais">
          {isPending ? "Carregando profissionais..." : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>Todos os profissionais</SelectItem>
        {professionals?.length === 0 && (
          <p className="px-2 py-1.5 text-body-sm text-neutral-600">
            Nenhum profissional cadastrado.
          </p>
        )}
        {professionals?.map((professional) => (
          <SelectItem key={professional.id} value={professional.id}>
            {professional.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

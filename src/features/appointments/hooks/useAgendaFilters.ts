"use client";

import { useState } from "react";
import { useProfessionalOptions, type ProfessionalOption } from "@/shared/api/lookups";

export interface AgendaFilters {
  professionalId: string;
  roomId: string;
  equipmentId: string;
}

const NO_PROFESSIONALS: ProfessionalOption[] = [];

export function useAgendaFilters(initialProfessionalId: string | undefined, enabled: boolean) {
  const [filters, setFilters] = useState<AgendaFilters>(() => ({
    professionalId: initialProfessionalId ?? "",
    roomId: "",
    equipmentId: "",
  }));
  const professionalOptions = useProfessionalOptions({ enabled });
  const { data: professionals, isError } = professionalOptions;

  const { professionalId } = filters;
  const confirmingProfessional = enabled && !!professionalId && !professionals && !isError;
  const known =
    enabled && !!professionals?.some((professional) => professional.id === professionalId);

  return {
    filters: !professionalId || known ? filters : { ...filters, professionalId: "" },
    confirmingProfessional,
    setFilters,
    professionals: professionals ?? NO_PROFESSIONALS,
    professionalOptions,
  };
}

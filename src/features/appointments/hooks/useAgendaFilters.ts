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
    professionalId: enabled ? (initialProfessionalId ?? "") : "",
    roomId: "",
    equipmentId: "",
  }));
  const { data: professionals, isError } = useProfessionalOptions({ enabled });

  const { professionalId } = filters;
  const known = professionals
    ? professionals.some((professional) => professional.id === professionalId)
    : !isError;

  return {
    filters: !professionalId || known ? filters : { ...filters, professionalId: "" },
    setFilters,
    professionals: professionals ?? NO_PROFESSIONALS,
  };
}

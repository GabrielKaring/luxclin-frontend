"use client";

import { useProfessionalOptions } from "@/shared/api/lookups";

export function useProfessionalName(professionalId: string): string | undefined {
  const { data } = useProfessionalOptions();

  if (!professionalId) return undefined;

  return data?.find((professional) => professional.id === professionalId)?.name;
}

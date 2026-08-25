"use client";

import { createContext, useContext, useMemo } from "react";

const ClinicTimezoneContext = createContext<string | undefined>(undefined);

interface ClinicTimezoneProviderProps {
  timezone: string | null;
  children: React.ReactNode;
}

/** Fuso ausente ou desconhecido vira `undefined`: o `Intl` cai no dispositivo, mas lança nos dois. */
function resolveTimeZone(timezone: string | null): string | undefined {
  if (!timezone) return undefined;

  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: timezone });

    return timezone;
  } catch {
    return undefined;
  }
}

export function ClinicTimezoneProvider({
  timezone,
  children,
}: Readonly<ClinicTimezoneProviderProps>) {
  const value = useMemo(() => resolveTimeZone(timezone), [timezone]);

  return (
    <ClinicTimezoneContext.Provider value={value}>
      {children}
    </ClinicTimezoneContext.Provider>
  );
}

export function useClinicTimezone(): string | undefined {
  return useContext(ClinicTimezoneContext);
}

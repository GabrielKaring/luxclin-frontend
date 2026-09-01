"use client";

import { createContext, useContext, useMemo } from "react";
import { safeTimeZone } from "@/shared/lib/datetime";

const ClinicTimezoneContext = createContext<string | undefined>(undefined);

interface ClinicTimezoneProviderProps {
  timezone: string | null;
  children: React.ReactNode;
}

export function ClinicTimezoneProvider({
  timezone,
  children,
}: Readonly<ClinicTimezoneProviderProps>) {
  const value = useMemo(() => safeTimeZone(timezone), [timezone]);

  return (
    <ClinicTimezoneContext.Provider value={value}>
      {children}
    </ClinicTimezoneContext.Provider>
  );
}

export function useClinicTimezone(): string | undefined {
  return useContext(ClinicTimezoneContext);
}

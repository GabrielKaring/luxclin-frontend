"use client";

import { createContext, useContext } from "react";

const ClinicTimezoneContext = createContext<string | undefined>(undefined);

interface ClinicTimezoneProviderProps {
  timezone: string | null;
  children: React.ReactNode;
}

export function ClinicTimezoneProvider({
  timezone,
  children,
}: Readonly<ClinicTimezoneProviderProps>) {
  return (
    <ClinicTimezoneContext.Provider value={timezone ?? undefined}>
      {children}
    </ClinicTimezoneContext.Provider>
  );
}

export function useClinicTimezone(): string | undefined {
  return useContext(ClinicTimezoneContext);
}

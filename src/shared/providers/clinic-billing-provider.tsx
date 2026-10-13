"use client";

import { createContext, useContext } from "react";
import type { ClinicBilling } from "@/shared/types/billing";

const ClinicBillingContext = createContext<ClinicBilling | null>(null);

interface ClinicBillingProviderProps {
  billing: ClinicBilling | null;
  children: React.ReactNode;
}

export function ClinicBillingProvider({ billing, children }: Readonly<ClinicBillingProviderProps>) {
  return <ClinicBillingContext.Provider value={billing}>{children}</ClinicBillingContext.Provider>;
}

export function useClinicBilling(): ClinicBilling | null {
  return useContext(ClinicBillingContext);
}

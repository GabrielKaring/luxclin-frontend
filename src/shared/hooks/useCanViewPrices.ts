"use client";

import { useCanAny } from "@/shared/providers/permissions-provider";

export function useCanViewPrices(): boolean {
  return useCanAny(["financial.view-reports", "appointments.view-all"]);
}

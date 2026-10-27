"use client";

import { useEffect } from "react";
import { isAccessDenied } from "@/shared/lib/http-error";

export function useReportAccessDenied(error: unknown, onAccessDenied?: (error: unknown) => void) {
  useEffect(() => {
    if (onAccessDenied && isAccessDenied(error)) onAccessDenied(error);
  }, [error, onAccessDenied]);
}

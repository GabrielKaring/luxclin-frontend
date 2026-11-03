"use client";

import { useCallback } from "react";
import { NetworkError } from "@/shared/api";
import { useActionErrorToast } from "@/shared/hooks/useActionErrorToast";
import { errorAccessStatus, errorCode } from "@/shared/lib/http-error";

export function useSettingsErrorToast(): (error: unknown, fallback: string) => void {
  const showError = useActionErrorToast();

  return useCallback(
    (error: unknown, fallback: string) =>
      showError(
        errorCode(error),
        error instanceof NetworkError ? error.message : fallback,
        errorAccessStatus(error),
      ),
    [showError],
  );
}

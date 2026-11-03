"use client";

import { useCallback } from "react";
import { errorAccessStatus, errorCode, networkMessage } from "@/shared/lib/http-error";
import { useActionErrorToast } from "./useActionErrorToast";

export function useMutationErrorToast(fallback?: string): (error: unknown) => void {
  const showError = useActionErrorToast();

  return useCallback(
    (error: unknown) =>
      showError(
        errorCode(error),
        networkMessage(error) ?? fallback ?? (error as Error).message,
        errorAccessStatus(error),
      ),
    [showError, fallback],
  );
}

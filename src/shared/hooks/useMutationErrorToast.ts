"use client";

import { useCallback } from "react";
import { errorAccessStatus, errorCode } from "@/shared/lib/http-error";
import { useActionErrorToast } from "./useActionErrorToast";

export function useMutationErrorToast(): (error: Error) => void {
  const showError = useActionErrorToast();

  return useCallback(
    (error: Error) => showError(errorCode(error), error.message, errorAccessStatus(error)),
    [showError],
  );
}

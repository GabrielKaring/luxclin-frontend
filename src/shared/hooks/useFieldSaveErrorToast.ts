"use client";

import { useCallback } from "react";
import { FieldSaveError } from "@/shared/api/fieldSaveError";
import { useMutationErrorToast } from "./useMutationErrorToast";

export function useFieldSaveErrorToast(): (error: Error) => void {
  const showError = useMutationErrorToast();

  return useCallback(
    (error: Error) => {
      if (!(error instanceof FieldSaveError) || error.notify) showError(error);
    },
    [showError],
  );
}

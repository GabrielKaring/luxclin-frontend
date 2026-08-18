import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { parseFieldErrors } from "@/shared/api";

export class OnboardingStepError extends Error {
  constructor(
    message: string,
    readonly body: unknown,
  ) {
    super(message);
    this.name = "OnboardingStepError";
  }
}

export function applyStepErrors<T extends FieldValues>(
  error: OnboardingStepError,
  setError: UseFormSetError<T>,
  rendered: readonly Path<T>[],
): string | null {
  const shown = Object.entries(parseFieldErrors(error.body)).filter(([field]) =>
    rendered.includes(field as Path<T>),
  );

  shown.forEach(([field, message]) => {
    setError(field as Path<T>, { message });
  });

  return shown.length > 0 ? null : error.message;
}

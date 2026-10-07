import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

export function applyFieldErrors<T extends FieldValues>(
  fields: Record<string, string>,
  fieldByApiKey: Record<string, Path<T>>,
  setError: UseFormSetError<T>,
): number {
  let applied = 0;

  for (const [apiKey, message] of Object.entries(fields)) {
    const field = fieldByApiKey[apiKey];
    if (!field) continue;

    setError(field, { message });
    applied += 1;
  }

  return applied;
}

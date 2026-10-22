import { toast } from "sonner";
import { codeMatches } from "@/shared/lib/http-error";
import { FORBIDDEN } from "@/shared/lib/http-status";
import { errorBody, parseApiError } from "./parseApiError";
import { parseFieldErrors } from "./parseFieldErrors";

export class FieldSaveError<F extends string> extends Error {
  constructor(
    message: string,
    readonly fields: Partial<Record<F, string>>,
    readonly notify: boolean,
  ) {
    super(message);
  }
}

export interface FieldSaveErrorMessages {
  fallback: string;
  forbidden?: string;
}

function placedField<F extends string>(key: string, fields: readonly F[]): F | null {
  const field = key.split(".")[0];
  return (fields as readonly string[]).includes(field) ? (field as F) : null;
}

export async function fieldSaveError<F extends string>(
  response: Response,
  fields: readonly F[],
  { fallback, forbidden }: FieldSaveErrorMessages,
): Promise<FieldSaveError<F>> {
  const body = await errorBody(response);
  if (forbidden && codeMatches(body.code, "FORBIDDEN", response.status, FORBIDDEN)) {
    return new FieldSaveError<F>(forbidden, {}, true);
  }

  const details = response.status === 422 ? parseFieldErrors(body) : {};
  const placed: Partial<Record<F, string>> = {};
  const unplaced: string[] = [];

  for (const [key, message] of Object.entries(details)) {
    const field = placedField(key, fields);
    if (field) placed[field] ??= message;
    else unplaced.push(message);
  }

  const hasPlaced = Object.keys(placed).length > 0;
  const message = unplaced[0] ?? parseApiError(body, fallback);

  return new FieldSaveError(message, placed, !hasPlaced || unplaced.length > 0);
}

export function showFieldSaveErrors<F extends string>(
  error: unknown,
  fields: readonly F[],
  setError: (field: F, error: { message: string }) => void,
) {
  if (!(error instanceof FieldSaveError)) return;
  for (const field of fields) {
    const message = (error as FieldSaveError<F>).fields[field];
    if (message) setError(field, { message });
  }
}

export function notifyFieldSaveError(err: Error) {
  if (!(err instanceof FieldSaveError) || err.notify) toast.error(err.message);
}

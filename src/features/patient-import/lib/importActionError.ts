import { parseApiError, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { codeMatches, httpLoadError, HttpLoadError } from "@/shared/lib/http-error";
import { CONFLICT, TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

function importActionMessage(response: Response, body: ApiErrorBody, fallback: string): string {
  if (response.status === TOO_MANY_REQUESTS) return waitMessage(retryAfterOrDefault(response));

  switch (body.code) {
    case "VALIDATION_ERROR": {
      const fields = parseFieldErrors(body);
      return fields.default_gender ?? fields.mapping ?? parseApiError(body, fallback);
    }
    case "RESOURCE_CONFLICT":
      return parseApiError(body, fallback);
    case "FORBIDDEN":
      return "Você não tem permissão para importar pacientes.";
    default:
      return fallback;
  }
}

export function isResourceConflict(error: unknown): boolean {
  return (
    error instanceof HttpLoadError &&
    codeMatches(error.code, "RESOURCE_CONFLICT", error.status, CONFLICT)
  );
}

export function importActionError(response: Response, fallback: string): Promise<HttpLoadError> {
  return httpLoadError(response, (body) => importActionMessage(response, body, fallback));
}

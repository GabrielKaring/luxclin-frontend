import { codeMatches, HttpLoadError, httpLoadError, PayloadError } from "@/shared/lib/http-error";
import { SERVICE_UNAVAILABLE_STATUS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";

export class RecommendationNotFoundError extends HttpLoadError {
  constructor(status: number, code: string | undefined) {
    super(status, "Ainda não há dados suficientes para este recorte.", undefined, code);
    this.name = "RecommendationNotFoundError";
  }
}

export class AnalyticsPayloadError extends PayloadError {
  constructor(field: string) {
    super(`Não foi possível ler o campo ${field} da recomendação.`);
    this.name = "AnalyticsPayloadError";
  }
}

const NOT_FOUND = "NOT_FOUND";

const SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE";

const VALIDATION_ERROR = "VALIDATION_ERROR";

export async function analyticsLoadError(
  response: Response,
  message: string,
): Promise<HttpLoadError> {
  const error = await httpLoadError(response, message);

  if (codeMatches(error.code, NOT_FOUND, response.status, 404)) {
    return new RecommendationNotFoundError(response.status, error.code);
  }

  return error;
}

export function isRecommendationNotFound(error: unknown): boolean {
  return error instanceof RecommendationNotFoundError;
}

function matchesCode(error: unknown, code: string, fallbackStatus: number): boolean {
  if (!(error instanceof HttpLoadError)) return false;

  return codeMatches(error.code, code, error.status, fallbackStatus);
}

export function isRecommendationUnavailable(error: unknown): boolean {
  return matchesCode(error, SERVICE_UNAVAILABLE, SERVICE_UNAVAILABLE_STATUS);
}

export function isRecommendationRejected(error: unknown): boolean {
  return matchesCode(error, VALIDATION_ERROR, UNPROCESSABLE_ENTITY);
}

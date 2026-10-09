import type { ApiErrorBody } from "@/shared/api";
import { HttpLoadError, PayloadError } from "@/shared/lib/http-error";
import { SERVICE_UNAVAILABLE_STATUS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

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

async function errorCode(response: Response): Promise<string | undefined> {
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

  return typeof body?.code === "string" ? body.code : undefined;
}

export async function analyticsLoadError(
  response: Response,
  message: string,
): Promise<HttpLoadError> {
  const code = await errorCode(response);

  if (code === NOT_FOUND || (code === undefined && response.status === 404)) {
    return new RecommendationNotFoundError(response.status, code);
  }

  return new HttpLoadError(response.status, message, parseRetryAfterSeconds(response), code);
}

export function isRecommendationNotFound(error: unknown): boolean {
  return error instanceof RecommendationNotFoundError;
}

function matchesCode(error: unknown, code: string, fallbackStatus: number): boolean {
  if (!(error instanceof HttpLoadError)) return false;
  if (error.code !== undefined) return error.code === code;

  return error.status === fallbackStatus;
}

export function isRecommendationUnavailable(error: unknown): boolean {
  return matchesCode(error, SERVICE_UNAVAILABLE, SERVICE_UNAVAILABLE_STATUS);
}

export function isRecommendationRejected(error: unknown): boolean {
  return matchesCode(error, VALIDATION_ERROR, UNPROCESSABLE_ENTITY);
}

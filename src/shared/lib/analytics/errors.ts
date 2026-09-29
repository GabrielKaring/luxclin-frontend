import type { ApiErrorBody } from "@/shared/api";
import { HttpLoadError, PayloadError } from "@/shared/lib/http-error";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";

export class AnalyticsLoadError extends HttpLoadError {
  constructor(
    status: number,
    public readonly code: string | undefined,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(status, message, retryAfterSeconds);
    this.name = "AnalyticsLoadError";
  }
}

export class RecommendationNotFoundError extends AnalyticsLoadError {
  constructor(status: number, code: string | undefined) {
    super(status, code, "Ainda não há dados suficientes para este recorte.");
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
const FORBIDDEN = "FORBIDDEN";

async function errorCode(response: Response): Promise<string | undefined> {
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

  return typeof body?.code === "string" ? body.code : undefined;
}

export async function analyticsLoadError(
  response: Response,
  message: string,
): Promise<AnalyticsLoadError> {
  const code = await errorCode(response);

  if (code === NOT_FOUND || (code === undefined && response.status === 404)) {
    return new RecommendationNotFoundError(response.status, code);
  }

  return new AnalyticsLoadError(response.status, code, message, parseRetryAfterSeconds(response));
}

export function isRecommendationNotFound(error: unknown): boolean {
  return error instanceof RecommendationNotFoundError;
}

export function isForbidden(error: unknown): boolean {
  if (!(error instanceof AnalyticsLoadError)) return false;

  return error.code === FORBIDDEN || (error.code === undefined && error.status === 403);
}

import { NetworkError } from "@/shared/api/client";
import { errorBody, type ApiErrorBody } from "@/shared/api/parseApiError";
import { text } from "./billing/normalize";
import {
  FORBIDDEN,
  isAutoRetryableStatus,
  isRetryableStatus,
  TOO_MANY_REQUESTS,
} from "./http-status";
import { DEFAULT_WAIT_SECONDS, parseRetryAfterSeconds, waitMessage } from "./throttle";

const FORBIDDEN_CODE = "FORBIDDEN";

export interface ApiErrorMeta {
  module?: string;
  requiredPlan?: string;
  deletionAt?: string;
  accessStatus?: string;
  blockedAt?: string;
}

export class HttpLoadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterSeconds?: number,
    public readonly code?: string,
    public readonly meta: ApiErrorMeta = {},
  ) {
    super(message);
    this.name = "HttpLoadError";
  }
}

export function errorCode(error: unknown): string | undefined {
  return error instanceof HttpLoadError ? error.code : undefined;
}

export function codeMatches(
  code: unknown,
  expected: string,
  status: number,
  fallbackStatus: number,
): boolean {
  if (typeof code === "string") return code === expected;

  return status === fallbackStatus;
}

export function errorAccessStatus(error: unknown): string | undefined {
  return error instanceof HttpLoadError ? error.meta.accessStatus : undefined;
}

function textOrUndefined(value: unknown): string | undefined {
  return text(value) ?? undefined;
}

export function bodyCode(body: ApiErrorBody): string | undefined {
  return typeof body.code === "string" ? body.code : undefined;
}

export function networkMessage(error: unknown): string | undefined {
  return error instanceof NetworkError ? error.message : undefined;
}

export function errorMeta(body: ApiErrorBody): ApiErrorMeta {
  return {
    module: textOrUndefined(body.module),
    requiredPlan: textOrUndefined(body.required_plan),
    deletionAt: textOrUndefined(body.deletion_at),
    accessStatus: textOrUndefined(body.status),
    blockedAt: textOrUndefined(body.blocked_at),
  };
}

export async function httpLoadError(
  response: Response,
  message: string | ((body: ApiErrorBody) => string),
): Promise<HttpLoadError> {
  const body = await errorBody(response);

  return new HttpLoadError(
    response.status,
    typeof message === "string" ? message : message(body),
    parseRetryAfterSeconds(response),
    textOrUndefined(body.code),
    errorMeta(body),
  );
}

export type AccessRestriction =
  | { kind: "plan"; module?: string; requiredPlan?: string }
  | { kind: "blocked" };

export function accessRestriction(error: unknown): AccessRestriction | null {
  if (!(error instanceof HttpLoadError)) return null;

  if (error.code === "PLAN_UPGRADE_REQUIRED") {
    return { kind: "plan", module: error.meta.module, requiredPlan: error.meta.requiredPlan };
  }

  if (error.code === "CLINIC_ACCESS_BLOCKED") return { kind: "blocked" };

  return null;
}

export class PayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadError";
  }
}

export function isUserRetryable(error: unknown): boolean {
  if (error instanceof PayloadError) return false;
  if (!(error instanceof HttpLoadError)) return true;

  return isRetryableStatus(error.status);
}

export function isAutoRetryable(error: unknown): boolean {
  if (error instanceof PayloadError) return false;
  if (!(error instanceof HttpLoadError)) return true;

  return isAutoRetryableStatus(error.status);
}

export function isForbidden(error: unknown): boolean {
  if (!(error instanceof HttpLoadError)) return false;

  return codeMatches(error.code, FORBIDDEN_CODE, error.status, FORBIDDEN);
}

export function isNotFound(error: unknown): boolean {
  return error instanceof HttpLoadError && codeMatches(error.code, "NOT_FOUND", error.status, 404);
}

export function isAccessDenied(error: unknown): boolean {
  return isForbidden(error) || accessRestriction(error) !== null;
}

export function throttleSeconds(error: unknown): number | undefined {
  if (!(error instanceof HttpLoadError) || error.status !== TOO_MANY_REQUESTS) return undefined;

  return error.retryAfterSeconds ?? DEFAULT_WAIT_SECONDS;
}

export function throttleMessage(error: unknown): string | undefined {
  const seconds = throttleSeconds(error);

  return seconds === undefined ? undefined : waitMessage(seconds);
}

export const TERMINAL_MESSAGE =
  "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar.";

export function failureMessage(error: unknown): string | undefined {
  if (error instanceof PayloadError) return error.message;
  if (!isUserRetryable(error)) return TERMINAL_MESSAGE;

  return throttleMessage(error);
}

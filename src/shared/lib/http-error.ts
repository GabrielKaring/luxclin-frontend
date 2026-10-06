import {
  FORBIDDEN,
  isAutoRetryableStatus,
  isRetryableStatus,
  TOO_MANY_REQUESTS,
} from "./http-status";
import { DEFAULT_WAIT_SECONDS, waitMessage } from "./throttle";

const FORBIDDEN_CODE = "FORBIDDEN";

export class HttpLoadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterSeconds?: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "HttpLoadError";
  }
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
  if (error.code !== undefined) return error.code === FORBIDDEN_CODE;

  return error.status === FORBIDDEN;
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

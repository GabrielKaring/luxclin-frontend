const RETRYABLE_CLIENT_STATUS = new Set([408, 429]);

export const ACCEPTED = 202;

export const NO_CONTENT = 204;

export const FORBIDDEN = 403;

export const NOT_FOUND = 404;

export const CONFLICT = 409;

export const UNPROCESSABLE_ENTITY = 422;

export const TOO_MANY_REQUESTS = 429;

export const INTERNAL_SERVER_ERROR = 500;

export const SERVICE_UNAVAILABLE_STATUS = 503;

export function isServerErrorStatus(status: number): boolean {
  return status >= INTERNAL_SERVER_ERROR;
}

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_CLIENT_STATUS.has(status) || isServerErrorStatus(status);
}

export function isAutoRetryableStatus(status: number): boolean {
  return status !== TOO_MANY_REQUESTS && isRetryableStatus(status);
}

const RETRYABLE_CLIENT_STATUS = new Set([408, 429]);

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_CLIENT_STATUS.has(status) || status >= 500;
}

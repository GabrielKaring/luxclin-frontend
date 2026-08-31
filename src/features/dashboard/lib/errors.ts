export class DashboardLoadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DashboardLoadError";
  }
}

export function isForbidden(error: unknown): boolean {
  return error instanceof DashboardLoadError && error.status === 403;
}

export function isRetryable(error: unknown): boolean {
  return !isForbidden(error);
}

import { HttpLoadError, PayloadError } from "@/shared/lib/http-error";

export class DashboardLoadError extends HttpLoadError {
  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(status, message, retryAfterSeconds);
    this.name = "DashboardLoadError";
  }
}

export class DashboardPayloadError extends PayloadError {
  constructor(field: string, where = "no painel") {
    super(`Não foi possível ler ${field} ${where}.`);
    this.name = "DashboardPayloadError";
  }
}

export { failureMessage } from "@/shared/lib/http-error";

export function isForbidden(error: unknown): boolean {
  return error instanceof DashboardLoadError && error.status === 403;
}

import { HttpLoadError, isUserRetryable, PayloadError, throttleMessage } from "@/shared/lib/http-error";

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

export const TERMINAL_MESSAGE =
  "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar.";

export function isForbidden(error: unknown): boolean {
  return error instanceof DashboardLoadError && error.status === 403;
}

export function failureMessage(error: unknown): string | undefined {
  if (error instanceof DashboardPayloadError) return error.message;
  if (!isUserRetryable(error)) return TERMINAL_MESSAGE;

  return throttleMessage(error);
}

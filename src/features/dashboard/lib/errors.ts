import { isRetryableStatus } from "@/shared/lib/http-status";

export class DashboardLoadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DashboardLoadError";
  }
}

export class DashboardPayloadError extends Error {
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

export function isRetryable(error: unknown): boolean {
  if (error instanceof DashboardPayloadError) return false;
  if (!(error instanceof DashboardLoadError)) return true;

  return isRetryableStatus(error.status);
}

export function failureMessage(error: unknown): string | undefined {
  if (error instanceof DashboardPayloadError) return error.message;
  if (!isRetryable(error)) return TERMINAL_MESSAGE;

  return undefined;
}

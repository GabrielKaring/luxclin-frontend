import { isRetryableStatus } from "@/shared/lib/http-status";

export class CommissionsLoadError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "CommissionsLoadError";
  }
}

export class FinancialPayloadError extends Error {
  constructor(field: string, where = "no extrato de comissões") {
    super(`Não foi possível ler o valor de ${field} ${where}.`);
    this.name = "FinancialPayloadError";
  }
}

export function isForbidden(error: unknown): boolean {
  return error instanceof CommissionsLoadError && error.status === 403;
}

export function isRetryable(error: unknown): boolean {
  if (error instanceof FinancialPayloadError) return false;
  if (!(error instanceof CommissionsLoadError)) return true;

  return isRetryableStatus(error.status);
}

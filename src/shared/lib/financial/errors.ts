import { HttpLoadError, PayloadError } from "@/shared/lib/http-error";

export class CommissionsLoadError extends HttpLoadError {
  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(status, message, retryAfterSeconds);
    this.name = "CommissionsLoadError";
  }
}

export class FinancialPayloadError extends PayloadError {
  constructor(field: string, where = "no extrato de comissões") {
    super(`Não foi possível ler o valor de ${field} ${where}.`);
    this.name = "FinancialPayloadError";
  }
}

export function isForbidden(error: unknown): boolean {
  return error instanceof CommissionsLoadError && error.status === 403;
}

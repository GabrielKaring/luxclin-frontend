import { PayloadError } from "@/shared/lib/http-error";

export class FinancialPayloadError extends PayloadError {
  constructor(field: string, where = "no extrato de comissões") {
    super(`Não foi possível ler o valor de ${field} ${where}.`);
    this.name = "FinancialPayloadError";
  }
}

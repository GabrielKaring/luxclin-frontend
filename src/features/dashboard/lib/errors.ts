import { PayloadError } from "@/shared/lib/http-error";

export class DashboardPayloadError extends PayloadError {
  constructor(field: string, where = "no painel") {
    super(`Não foi possível ler ${field} ${where}.`);
    this.name = "DashboardPayloadError";
  }
}

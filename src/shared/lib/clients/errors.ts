import { HttpLoadError } from "@/shared/lib/http-error";
import { FORBIDDEN } from "@/shared/lib/http-status";

export class ClientNotFoundError extends Error {
  constructor() {
    super("Paciente não encontrado.");
    this.name = "ClientNotFoundError";
  }
}

export const retryUnlessClientNotFound = (failureCount: number, error: Error) =>
  !(error instanceof ClientNotFoundError) &&
  !(error instanceof HttpLoadError && error.status === FORBIDDEN) &&
  failureCount < 1;

export class ClientNotFoundError extends Error {
  constructor() {
    super("Paciente não encontrado.");
    this.name = "ClientNotFoundError";
  }
}

export const retryUnlessClientNotFound = (failureCount: number, error: Error) =>
  !(error instanceof ClientNotFoundError) && failureCount < 1;

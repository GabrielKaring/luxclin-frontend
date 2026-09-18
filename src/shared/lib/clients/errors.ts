export class ClientNotFoundError extends Error {
  constructor() {
    super("Paciente não encontrado.");
    this.name = "ClientNotFoundError";
  }
}

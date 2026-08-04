export class PatientNotFoundError extends Error {
  constructor() {
    super("Paciente não encontrado.");
    this.name = "PatientNotFoundError";
  }
}

export class SessionNotFoundError extends Error {
  constructor() {
    super("Sessão não encontrada.");
    this.name = "SessionNotFoundError";
  }
}

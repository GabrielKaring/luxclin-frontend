export class PatientNotFoundError extends Error {
  constructor() {
    super("Paciente não encontrado.");
    this.name = "PatientNotFoundError";
  }
}

export class UnreadableImageError extends Error {
  constructor(fileName: string) {
    super(`Não foi possível abrir a foto "${fileName}" neste navegador. Envie a foto em JPEG ou PNG.`);
    this.name = "UnreadableImageError";
  }
}

export class SessionNotFoundError extends Error {
  constructor() {
    super("Sessão não encontrada.");
    this.name = "SessionNotFoundError";
  }
}

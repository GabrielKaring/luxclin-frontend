export const RECORD_SAVE_FAILED_MESSAGE = "Erro ao salvar o prontuário.";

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

export class PhotoUploadError extends Error {
  readonly photoErrors: ReadonlyMap<number, string>;

  constructor(message: string, photoErrors: ReadonlyMap<number, string>) {
    super(message);
    this.name = "PhotoUploadError";
    this.photoErrors = photoErrors;
  }
}

export class SessionNotFoundError extends Error {
  constructor() {
    super("Sessão não encontrada.");
    this.name = "SessionNotFoundError";
  }
}

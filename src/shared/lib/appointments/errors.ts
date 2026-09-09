import { HttpLoadError } from "@/shared/lib/http-error";

export class AgendaLoadError extends HttpLoadError {
  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(status, message, retryAfterSeconds);
    this.name = "AgendaLoadError";
  }
}

export function isForbidden(error: unknown): boolean {
  return error instanceof AgendaLoadError && error.status === 403;
}

export type ConflictResource = "professional" | "room" | "equipment";

export class AppointmentConflictError extends Error {
  constructor(
    public readonly conflict: ConflictResource,
    message: string,
    /** Próximos horários livres sugeridos pelo backend (ISO 8601). */
    public readonly suggestions: string[] = [],
  ) {
    super(message);
    this.name = "AppointmentConflictError";
  }
}

const CONFLICT_LABELS: Record<ConflictResource, string> = {
  professional: "Profissional indisponível neste horário",
  room: "Sala já ocupada neste horário",
  equipment: "Equipamento em uso neste horário",
};

export function conflictLabel(conflict: ConflictResource): string {
  return CONFLICT_LABELS[conflict] ?? "Conflito de recurso detectado";
}

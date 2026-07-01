export type ConflictResource = "professional" | "room" | "equipment";

/** Erro lançado quando o backend responde 409 (RESOURCE_CONFLICT). */
export class AppointmentConflictError extends Error {
  constructor(
    public readonly conflict: ConflictResource,
    message: string,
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

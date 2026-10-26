import { parseApiError } from "@/shared/api/parseApiError";

export type ConflictResource = "professional" | "room" | "equipment";

export class AppointmentConflictError extends Error {
  constructor(
    public readonly conflict: ConflictResource,
    message: string,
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

export async function throwAppointmentError(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as {
    message?: string;
    conflict?: ConflictResource;
    suggestions?: string[];
  };

  if (response.status === 409 && body.conflict) {
    throw new AppointmentConflictError(
      body.conflict,
      parseApiError(body, "Conflito de recurso."),
      body.suggestions ?? [],
    );
  }
  throw new Error(parseApiError(body));
}

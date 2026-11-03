import { parseApiError, type ApiErrorBody } from "@/shared/api/parseApiError";
import { type ApiErrorMeta, codeMatches, errorMeta, HttpLoadError } from "@/shared/lib/http-error";
import { NOT_FOUND, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";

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

export class AppointmentRequestError extends HttpLoadError {
  constructor(
    status: number,
    message: string,
    code?: string,
    public readonly fields: readonly string[] = [],
    meta: ApiErrorMeta = {},
  ) {
    super(status, message, undefined, code, meta);
    this.name = "AppointmentRequestError";
  }
}

export function isStatusOutdated(error: unknown): boolean {
  return (
    error instanceof AppointmentRequestError &&
    error.status === UNPROCESSABLE_ENTITY &&
    error.fields.includes("status")
  );
}

export function isAppointmentGone(error: unknown): boolean {
  return (
    error instanceof AppointmentRequestError &&
    codeMatches(error.code, "NOT_FOUND", error.status, NOT_FOUND)
  );
}

export async function throwAppointmentError(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as ApiErrorBody & {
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
  throw new AppointmentRequestError(
    response.status,
    parseApiError(body),
    typeof body.code === "string" ? body.code : undefined,
    body.details && typeof body.details === "object" ? Object.keys(body.details) : [],
    errorMeta(body),
  );
}

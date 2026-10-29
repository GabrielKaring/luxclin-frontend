import { api, errorBody } from "@/shared/api";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault } from "@/shared/lib/throttle";
import { safeTimeZone } from "@/shared/lib/datetime";

const INVALID_LINK_MESSAGE =
  "Este link não é válido. Confira se abriu o endereço completo do e-mail ou fale com a clínica.";

const CANCELLED_MESSAGE = "Este atendimento foi cancelado. Para remarcar, fale com a clínica.";

const EXPIRED_MESSAGE = "Este link expirou.";

const UNDER_REVIEW_MESSAGE =
  "Este horário precisa ser revisto pela clínica. Aguarde o contato dela.";

export const UNAVAILABLE_MESSAGE =
  "Não foi possível falar com o servidor agora. Verifique a conexão e tente de novo.";

export interface AppointmentConfirmation {
  status: "pending" | "confirmed";
  startsAt: string;
  timeZone: string;
  clinicName: string;
}

export interface ConfirmationResult extends AppointmentConfirmation {
  alreadyConfirmed: boolean;
}

export class AppointmentConfirmationError extends Error {
  readonly code?: string;
  readonly serverMessage?: string;
  readonly retryAfterSeconds?: number;

  constructor({
    code,
    serverMessage,
    retryAfterSeconds,
  }: { code?: string; serverMessage?: string; retryAfterSeconds?: number } = {}) {
    super(serverMessage ?? UNAVAILABLE_MESSAGE);
    this.name = "AppointmentConfirmationError";
    this.code = code;
    this.serverMessage = serverMessage;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface DeadLink {
  title: string;
  message: string;
  kind: "link" | "cancelled" | "review";
}

export const INVALID_LINK: DeadLink = {
  title: "Link inválido",
  message: INVALID_LINK_MESSAGE,
  kind: "link",
};

export function deadLinkFrom(error: unknown): DeadLink | null {
  if (!(error instanceof AppointmentConfirmationError)) return null;

  switch (error.code) {
    case "CONFIRMATION_LINK_INVALID":
      return { ...INVALID_LINK, message: error.serverMessage ?? INVALID_LINK_MESSAGE };
    case "VALIDATION_ERROR":
      return INVALID_LINK;
    case "CONFIRMATION_APPOINTMENT_CANCELLED":
      return {
        title: "Atendimento cancelado",
        message: error.serverMessage ?? CANCELLED_MESSAGE,
        kind: "cancelled",
      };
    case "CONFIRMATION_LINK_EXPIRED":
      return {
        title: "Este link expirou",
        message: error.serverMessage ?? EXPIRED_MESSAGE,
        kind: "link",
      };
    case "CONFIRMATION_UNDER_REVIEW":
      return {
        title: "Horário em revisão",
        message: error.serverMessage ?? UNDER_REVIEW_MESSAGE,
        kind: "review",
      };
    default:
      return null;
  }
}

export function throttleSecondsOf(error: unknown): number | undefined {
  return error instanceof AppointmentConfirmationError ? error.retryAfterSeconds : undefined;
}

async function confirmationFailure(response: Response): Promise<AppointmentConfirmationError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new AppointmentConfirmationError({ retryAfterSeconds: retryAfterOrDefault(response) });
  }

  if (response.status >= 500) return new AppointmentConfirmationError();

  const body = await errorBody(response);
  const message = typeof body.message === "string" ? body.message.trim() : "";

  return new AppointmentConfirmationError({
    code: typeof body.code === "string" ? body.code : undefined,
    serverMessage: message || undefined,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function confirmationFrom(data: unknown): AppointmentConfirmation {
  if (!isRecord(data) || !isRecord(data.clinic)) throw new AppointmentConfirmationError();

  const { status, starts_at: startsAt, timezone } = data;
  const clinicName = data.clinic.name;

  const valid =
    (status === "pending" || status === "confirmed") &&
    typeof startsAt === "string" &&
    !Number.isNaN(Date.parse(startsAt)) &&
    typeof clinicName === "string";

  if (!valid) throw new AppointmentConfirmationError();

  return {
    status,
    startsAt,
    timeZone: typeof timezone === "string" ? timezone : "",
    clinicName,
  };
}

async function requestConfirmation(path: string, init: RequestInit): Promise<unknown> {
  let response: Response;

  try {
    response = await api(path, { ...init, headers: { Accept: "application/json", ...init.headers } }, false);
  } catch {
    throw new AppointmentConfirmationError();
  }

  if (!response.ok) throw await confirmationFailure(response);

  const body: unknown = await response.json().catch(() => null);

  return isRecord(body) ? body.data : null;
}

export async function fetchConfirmation(token: string): Promise<AppointmentConfirmation> {
  const data = await requestConfirmation(
    `/api/proxy/api/v1/appointment-confirmation?token=${encodeURIComponent(token)}`,
    { method: "GET" },
  );

  return confirmationFrom(data);
}

export async function submitConfirmation(token: string): Promise<ConfirmationResult> {
  const data = await requestConfirmation("/api/proxy/api/v1/appointment-confirmation", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });

  return {
    ...confirmationFrom(data),
    alreadyConfirmed: isRecord(data) && data.already_confirmed === true,
  };
}

export function formatAppointmentDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: safeTimeZone(timeZone),
  });
}

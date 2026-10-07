import type { QueryClient } from "@tanstack/react-query";
import { api, parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import type { MeResponse } from "@/shared/hooks/useMe";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

export const CONNECTION_MESSAGE =
  "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

interface EmailChangeErrorDetails {
  code?: string;
  fields?: Record<string, string>;
  retryAfterSeconds?: number;
}

export class EmailChangeError extends Error {
  readonly code?: string;
  readonly fields: Record<string, string>;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    { code, fields = {}, retryAfterSeconds }: EmailChangeErrorDetails = {},
  ) {
    super(message);
    this.name = "EmailChangeError";
    this.code = code;
    this.fields = fields;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function emailChangeFailure(
  response: Response,
  fallback: string,
): Promise<EmailChangeError> {
  if (response.status === TOO_MANY_REQUESTS) {
    const seconds = retryAfterOrDefault(response);

    return new EmailChangeError(waitMessage(seconds), { retryAfterSeconds: seconds });
  }

  const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
  const serverMessage = typeof body.message === "string" ? body.message.trim() : "";
  const message = response.status < 500 && serverMessage ? serverMessage : fallback;

  return new EmailChangeError(message, { code: body.code, fields: parseFieldErrors(body) });
}

async function pendingEmailFrom(response: Response): Promise<string | null> {
  const payload = (await response.json().catch(() => null)) as {
    data?: { pending_email?: unknown };
  } | null;
  const pendingEmail = payload?.data?.pending_email;

  return typeof pendingEmail === "string" && pendingEmail ? pendingEmail : null;
}

export async function requestPendingEmail(
  path: string,
  init: RequestInit,
  fallback: string,
): Promise<string | null> {
  let response: Response;

  try {
    response = await api(path, init);
  } catch {
    throw new EmailChangeError(CONNECTION_MESSAGE);
  }

  if (!response.ok) throw await emailChangeFailure(response, fallback);

  return pendingEmailFrom(response);
}

export function syncPendingEmail(queryClient: QueryClient, pendingEmail: string | null) {
  if (pendingEmail !== null) {
    queryClient.setQueryData<MeResponse>(["me"], (current) =>
      current ? { data: { ...current.data, pending_email: pendingEmail } } : current,
    );
  }

  void queryClient.invalidateQueries({ queryKey: ["me"] });
}

export function throttleSecondsOf(error: unknown): number | undefined {
  return error instanceof EmailChangeError ? error.retryAfterSeconds : undefined;
}

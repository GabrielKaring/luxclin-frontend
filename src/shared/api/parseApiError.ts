import { API_UNAVAILABLE_MESSAGE } from "@/shared/lib/api-unavailable";
import { isServerErrorStatus } from "@/shared/lib/http-status";

export interface ApiErrorBody {
  error?: boolean;
  code?: string;
  message?: string;
  details?: Record<string, string[] | string> | null;
  module?: string;
  required_plan?: string;
  deletion_at?: string | null;
  status?: string;
  blocked_at?: string | null;
}

export function displayableErrorBody(status: number, body: ApiErrorBody): ApiErrorBody {
  if (!isServerErrorStatus(status)) return body;

  const message = body.code === "API_UNAVAILABLE" ? API_UNAVAILABLE_MESSAGE : undefined;

  return { ...body, message, details: undefined };
}

export async function errorBody(response: Response): Promise<ApiErrorBody> {
  const body: unknown = await response.json().catch(() => null);

  return displayableErrorBody(
    response.status,
    body !== null && typeof body === "object" ? (body as ApiErrorBody) : {},
  );
}

export function parseApiError(
  body: unknown,
  fallback = "Ocorreu um erro inesperado. Tente novamente."
): string {
  if (!body || typeof body !== "object") return fallback;

  const { message, details } = body as ApiErrorBody;

  if (details && typeof details === "object") {
    for (const value of Object.values(details)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first.trim()) return first;
    }
  }

  if (typeof message === "string" && message.trim()) return message;

  return fallback;
}

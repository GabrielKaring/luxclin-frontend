export interface ApiErrorBody {
  error?: boolean;
  code?: string;
  message?: string;
  details?: Record<string, string[] | string> | null;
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

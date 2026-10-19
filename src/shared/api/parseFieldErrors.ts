import type { ApiErrorBody } from "./parseApiError";

export function parseFieldErrors(body: unknown): Record<string, string> {
  if (!body || typeof body !== "object") return {};

  const { details } = body as ApiErrorBody;
  if (!details || typeof details !== "object") return {};

  const fields: Record<string, string> = {};

  for (const [field, value] of Object.entries(details)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === "string" && message.trim()) fields[field] = message;
  }

  return fields;
}

import type { ApiErrorBody } from "./parseApiError";

/**
 * Converte o `details` de um erro 422 no mapa `campo → mensagem` esperado pelo
 * `setError` do React Hook Form.
 *
 * Complementa o `parseApiError`, que reduz a resposta a uma única string e serve
 * para toast: aqui cada campo preserva a sua mensagem, para ser exibida junto do
 * input correspondente. Campos sem mensagem utilizável são omitidos, e o
 * resultado vazio indica que não há nada a exibir por campo.
 *
 * @example
 * const body = await response.json().catch(() => ({}));
 * Object.entries(parseFieldErrors(body)).forEach(([field, message]) =>
 *   setError(field as keyof FormValues, { message })
 * );
 */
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

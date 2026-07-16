/*
 * TODO(parseApiError): migrar os demais call sites já existentes que ainda
 * usam o padrão antigo `error.message ?? "..."` para `parseApiError(error, "...")`,
 * para que também exibam a mensagem específica de `details` dos erros 422.
 * Pontos pendentes (verificar linhas ao aplicar):
 *   - features/appointments/hooks/useAppointments.ts  → createAppointment
 *       Nota: o onError detecta conflito via `error instanceof AppointmentConflictError`
 *       (lançado no 409 com `body.conflict`) — a detecção não depende da mensagem,
 *       então a migração para parseApiError não a afeta.
 *   - features/rooms/hooks/useRooms.ts                → create/update/deactivate
 *   - features/equipment/hooks/useEquipment.ts        → create/update/deactivate
 *   - features/procedures/hooks/useProcedures.ts      → create/deactivate
 *   - features/patients/hooks/useClients.ts           → create/update
 *   - features/auth/components/SetPasswordForm.tsx    → toast.error(error.message ?? ...)
 */

/**
 * Formato de erro padronizado retornado pela API.
 *
 * @example
 * {
 *   "error": true,
 *   "code": "VALIDATION_ERROR",
 *   "message": "Os dados fornecidos são inválidos.",
 *   "details": { "email": ["O e-mail já está em uso."] }
 * }
 */
export interface ApiErrorBody {
  error?: boolean;
  code?: string;
  message?: string;
  details?: Record<string, string[] | string> | null;
}

/**
 * Extrai a mensagem de erro mais específica de uma resposta de erro da API.
 *
 * A API padroniza erros de validação/regra de negócio com uma `message` genérica
 * no topo e as mensagens específicas por campo em `details`. Esta função prioriza
 * a primeira mensagem de `details`, com fallback para `message` e, por último,
 * para um texto padrão fornecido.
 *
 * @param body Corpo da resposta de erro já parseado (pode ser desconhecido).
 * @param fallback Mensagem exibida quando nenhuma mensagem específica é encontrada.
 * @example
 * const error = await response.json().catch(() => ({}));
 * throw new Error(parseApiError(error, "Erro ao criar usuário."));
 */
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

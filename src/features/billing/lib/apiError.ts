import { parseApiError, type ApiErrorBody } from "@/shared/api";
import {
  CONFLICT,
  SERVICE_UNAVAILABLE_STATUS,
  TOO_MANY_REQUESTS,
  UNPROCESSABLE_ENTITY,
} from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

export const VALIDATION_ERROR = "VALIDATION_ERROR";

export const RESOURCE_CONFLICT = "RESOURCE_CONFLICT";

export const SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE";

export const GATEWAY_UNAVAILABLE_MESSAGE =
  "Não foi possível abrir o pagamento agora. Tente de novo.";

export function codeMatches(
  body: ApiErrorBody,
  code: string,
  status: number,
  fallbackStatus: number,
): boolean {
  if (typeof body.code === "string") return body.code === code;

  return status === fallbackStatus;
}

export async function errorBody(response: Response): Promise<ApiErrorBody> {
  return ((await response.json().catch(() => null)) ?? {}) as ApiErrorBody;
}

export class BillingActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingActionError";
  }
}

export interface BillingActionMessages {
  conflict: string;
  fallback: string;
  unavailable?: string;
}

export async function billingActionError(
  response: Response,
  messages: BillingActionMessages,
): Promise<BillingActionError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new BillingActionError(waitMessage(retryAfterOrDefault(response)));
  }

  const body = await errorBody(response);

  if (codeMatches(body, VALIDATION_ERROR, response.status, UNPROCESSABLE_ENTITY)) {
    return new BillingActionError(parseApiError(body, messages.fallback));
  }

  if (codeMatches(body, RESOURCE_CONFLICT, response.status, CONFLICT)) {
    return new BillingActionError(messages.conflict);
  }

  if (codeMatches(body, SERVICE_UNAVAILABLE, response.status, SERVICE_UNAVAILABLE_STATUS)) {
    return new BillingActionError(messages.unavailable ?? messages.fallback);
  }

  return new BillingActionError(messages.fallback);
}

export function billingActionMessage(error: unknown, fallback: string): string {
  return error instanceof BillingActionError ? error.message : fallback;
}

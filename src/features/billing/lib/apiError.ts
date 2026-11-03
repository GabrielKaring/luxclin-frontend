import { errorBody, NetworkError, parseApiError } from "@/shared/api";
import { accessDenialCode, accessDenialMessage } from "@/shared/lib/billing/access-denial";
import { codeMatches } from "@/shared/lib/http-error";
import {
  CONFLICT,
  SERVICE_UNAVAILABLE_STATUS,
  TOO_MANY_REQUESTS,
  UNPROCESSABLE_ENTITY,
} from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

export const GATEWAY_UNAVAILABLE_MESSAGE =
  "Não foi possível abrir o pagamento agora. Tente de novo.";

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

function backMessage(message: unknown): string | null {
  return typeof message === "string" && message.trim() ? message : null;
}

export async function billingActionError(
  response: Response,
  messages: BillingActionMessages,
): Promise<BillingActionError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new BillingActionError(waitMessage(retryAfterOrDefault(response)));
  }

  const body = await errorBody(response);
  const denial = accessDenialCode(body.code);

  if (denial) return new BillingActionError(accessDenialMessage(denial));

  if (codeMatches(body.code, "VALIDATION_ERROR", response.status, UNPROCESSABLE_ENTITY)) {
    return new BillingActionError(parseApiError(body, messages.fallback));
  }

  if (codeMatches(body.code, "RESOURCE_CONFLICT", response.status, CONFLICT)) {
    return new BillingActionError(backMessage(body.message) ?? messages.conflict);
  }

  if (codeMatches(body.code, "SERVICE_UNAVAILABLE", response.status, SERVICE_UNAVAILABLE_STATUS)) {
    return new BillingActionError(messages.unavailable ?? messages.fallback);
  }

  return new BillingActionError(messages.fallback);
}

export function billingActionMessage(error: unknown, fallback: string): string {
  return error instanceof BillingActionError || error instanceof NetworkError
    ? error.message
    : fallback;
}

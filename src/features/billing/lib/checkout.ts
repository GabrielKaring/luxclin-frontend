import { parseApiError, type ApiErrorBody } from "@/shared/api";
import {
  CONFLICT,
  SERVICE_UNAVAILABLE_STATUS,
  TOO_MANY_REQUESTS,
  UNPROCESSABLE_ENTITY,
} from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";

export const CLINIC_DATA_HREF = "/settings?section=clinic";

const VALIDATION_ERROR = "VALIDATION_ERROR";

const RESOURCE_CONFLICT = "RESOURCE_CONFLICT";

const SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE";

const MISSING_DOCUMENT_MESSAGE = "Complete o CNPJ nos dados da clínica antes de assinar.";

const ACTIVE_SUBSCRIPTION_MESSAGE = "Sua clínica já tem uma assinatura ativa.";

const GATEWAY_UNAVAILABLE_MESSAGE = "Não foi possível abrir o pagamento agora. Tente de novo.";

const FALLBACK_MESSAGE = "Não foi possível iniciar a assinatura. Tente de novo.";

export class CheckoutError extends Error {
  constructor(
    message: string,
    public readonly missingClinicDocument = false,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

function matches(
  body: ApiErrorBody,
  code: string,
  status: number,
  fallbackStatus: number,
): boolean {
  if (typeof body.code === "string") return body.code === code;

  return status === fallbackStatus;
}

function missingDocument(body: ApiErrorBody): boolean {
  return Boolean(body.details && typeof body.details === "object" && "document" in body.details);
}

export async function checkoutError(response: Response): Promise<CheckoutError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new CheckoutError(waitMessage(retryAfterOrDefault(response)));
  }

  const body = ((await response.json().catch(() => null)) ?? {}) as ApiErrorBody;

  if (matches(body, VALIDATION_ERROR, response.status, UNPROCESSABLE_ENTITY)) {
    return missingDocument(body)
      ? new CheckoutError(MISSING_DOCUMENT_MESSAGE, true)
      : new CheckoutError(parseApiError(body, FALLBACK_MESSAGE));
  }

  if (matches(body, RESOURCE_CONFLICT, response.status, CONFLICT)) {
    return new CheckoutError(ACTIVE_SUBSCRIPTION_MESSAGE);
  }

  if (matches(body, SERVICE_UNAVAILABLE, response.status, SERVICE_UNAVAILABLE_STATUS)) {
    return new CheckoutError(GATEWAY_UNAVAILABLE_MESSAGE);
  }

  return new CheckoutError(FALLBACK_MESSAGE);
}

const NAVIGABLE_PROTOCOLS = new Set(["https:", "http:"]);

function isNavigable(url: string): boolean {
  try {
    return NAVIGABLE_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

export function checkoutUrl(body: unknown): string {
  const url = (body as { data?: { checkout_url?: unknown } } | null)?.data?.checkout_url;

  if (typeof url === "string" && isNavigable(url)) return url;

  throw new CheckoutError(GATEWAY_UNAVAILABLE_MESSAGE);
}

export function asCheckoutError(error: unknown): CheckoutError {
  return error instanceof CheckoutError ? error : new CheckoutError(FALLBACK_MESSAGE);
}

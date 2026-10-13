import { errorBody, parseApiError, type ApiErrorBody } from "@/shared/api";
import { navigableUrl } from "@/shared/lib/billing/normalize";
import { codeMatches } from "@/shared/lib/http-error";
import {
  CONFLICT,
  SERVICE_UNAVAILABLE_STATUS,
  TOO_MANY_REQUESTS,
  UNPROCESSABLE_ENTITY,
} from "@/shared/lib/http-status";
import { retryAfterOrDefault, waitMessage } from "@/shared/lib/throttle";
import { GATEWAY_UNAVAILABLE_MESSAGE } from "./apiError";

const MISSING_DOCUMENT_MESSAGE = "Complete o CNPJ nos dados da clínica antes de assinar.";

const ACTIVE_SUBSCRIPTION_MESSAGE =
  "Sua clínica já tem uma assinatura em andamento. Se o pagamento estiver pendente, o cartão será cobrado de novo automaticamente; se a cobrança continuar falhando, você poderá assinar de novo.";

const FALLBACK_MESSAGE = "Não foi possível iniciar a assinatura. Tente de novo.";

interface CheckoutErrorOptions {
  missingClinicDocument?: boolean;
  hasActiveSubscription?: boolean;
}

export class CheckoutError extends Error {
  readonly missingClinicDocument: boolean;
  readonly hasActiveSubscription: boolean;

  constructor(
    message: string,
    { missingClinicDocument = false, hasActiveSubscription = false }: CheckoutErrorOptions = {},
  ) {
    super(message);
    this.name = "CheckoutError";
    this.missingClinicDocument = missingClinicDocument;
    this.hasActiveSubscription = hasActiveSubscription;
  }
}

function missingDocument(body: ApiErrorBody): boolean {
  return Boolean(body.details && typeof body.details === "object" && "document" in body.details);
}

export async function checkoutError(response: Response): Promise<CheckoutError> {
  if (response.status === TOO_MANY_REQUESTS) {
    return new CheckoutError(waitMessage(retryAfterOrDefault(response)));
  }

  const body = await errorBody(response);

  if (codeMatches(body.code, "VALIDATION_ERROR", response.status, UNPROCESSABLE_ENTITY)) {
    return missingDocument(body)
      ? new CheckoutError(MISSING_DOCUMENT_MESSAGE, { missingClinicDocument: true })
      : new CheckoutError(parseApiError(body, FALLBACK_MESSAGE));
  }

  if (codeMatches(body.code, "RESOURCE_CONFLICT", response.status, CONFLICT)) {
    return new CheckoutError(ACTIVE_SUBSCRIPTION_MESSAGE, { hasActiveSubscription: true });
  }

  if (codeMatches(body.code, "SERVICE_UNAVAILABLE", response.status, SERVICE_UNAVAILABLE_STATUS)) {
    return new CheckoutError(GATEWAY_UNAVAILABLE_MESSAGE);
  }

  return new CheckoutError(FALLBACK_MESSAGE);
}

export function checkoutUrl(body: unknown): string {
  const data = (body as { data?: { checkout_url?: unknown } } | null)?.data;
  const url = navigableUrl(data?.checkout_url);

  if (url) return url;

  throw new CheckoutError(GATEWAY_UNAVAILABLE_MESSAGE);
}

export function asCheckoutError(error: unknown): CheckoutError {
  return error instanceof CheckoutError ? error : new CheckoutError(FALLBACK_MESSAGE);
}

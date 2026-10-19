import { throttleMessage } from "@/shared/lib/http-error";

export const CHECKOUT_POLL_INTERVAL_MS = 3_000;

export const CHECKOUT_POLL_TIMEOUT_MS = 60_000;

export const DASHBOARD_HREF = "/dashboard";

const VERIFY_FAILURE_MESSAGE = "Não foi possível verificar o pagamento agora. Tente de novo.";

export function verifyFailureMessage(error: unknown): string {
  return throttleMessage(error) ?? VERIFY_FAILURE_MESSAGE;
}

import { accessDenialCode } from "@/shared/lib/billing/access-denial";
import { errorCode } from "@/shared/lib/http-error";

export const PORTAL_UNAVAILABLE_MESSAGE = "Portal indisponível no momento. Fale com a clínica.";

const CONNECTION_MESSAGE = "Verifique a conexão e tente de novo.";

export function isPortalUnavailable(code: unknown): boolean {
  return accessDenialCode(code) !== undefined;
}

export function portalLoadMessage(error: unknown): string {
  return isPortalUnavailable(errorCode(error)) ? PORTAL_UNAVAILABLE_MESSAGE : CONNECTION_MESSAGE;
}

import { accessDenialCode } from "@/shared/lib/billing/access-denial";

export const PORTAL_UNAVAILABLE_MESSAGE = "Portal indisponível no momento. Fale com a clínica.";

export function isPortalUnavailable(code: unknown): boolean {
  return accessDenialCode(code) !== undefined;
}

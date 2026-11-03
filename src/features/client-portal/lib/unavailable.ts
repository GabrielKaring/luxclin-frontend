import { errorCode } from "@/shared/lib/http-error";
import { isPortalUnavailable, PORTAL_UNAVAILABLE_MESSAGE } from "@/shared/lib/portal-unavailable";

const CONNECTION_MESSAGE = "Verifique a conexão e tente de novo.";

export function portalLoadMessage(error: unknown): string {
  return isPortalUnavailable(errorCode(error)) ? PORTAL_UNAVAILABLE_MESSAGE : CONNECTION_MESSAGE;
}

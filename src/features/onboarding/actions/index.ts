"use server";

import { cookies, headers as requestHeaders } from "next/headers";
import { apiUrl } from "@/shared/lib/api-url";
import { trustedClientIp } from "@/shared/lib/client-ip";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";

export type OnboardingSessionResult =
  | { status: "ok" }
  | { status: "link-refused" }
  | { status: "unavailable" };


export async function startOnboardingSessionAction(
  token: string,
): Promise<OnboardingSessionResult> {
  const clientIp = trustedClientIp(await requestHeaders());

  let response: Response;

  try {
    response = await fetch(`${apiUrl()}/api/v1/onboarding/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      body: JSON.stringify({ token }),
      cache: "no-store",
    });
  } catch {
    return { status: "unavailable" };
  }

  if (
    response.status >= 500 ||
    response.status === 404 ||
    response.status === 405 ||
    response.status === TOO_MANY_REQUESTS
  ) {
    return { status: "unavailable" };
  }

  if (!response.ok) return { status: "link-refused" };

  const json = await response.json().catch(() => null);
  const { access_token, refresh_token } = json?.data ?? json ?? {};

  if (!access_token || !refresh_token) return { status: "unavailable" };

  const store = await cookies();
  store.set(COOKIE_NAMES.ACCESS_TOKEN, access_token, cookieOptions);
  store.set(COOKIE_NAMES.REFRESH_TOKEN, refresh_token, cookieOptions);
  store.delete(COOKIE_NAMES.SESSION_RETRY);

  return { status: "ok" };
}

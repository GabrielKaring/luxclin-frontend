"use server";

import { cookies } from "next/headers";
import { TOO_MANY_REQUESTS } from "@/shared/lib/http-status";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type OnboardingSessionResult =
  | { status: "ok" }
  | { status: "link-refused" }
  | { status: "unavailable" };


export async function startOnboardingSessionAction(
  token: string,
): Promise<OnboardingSessionResult> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/v1/onboarding/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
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

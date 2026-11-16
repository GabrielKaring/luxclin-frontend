import "server-only";
import { NextResponse } from "next/server";
import { apiUrl } from "@/shared/lib/api-url";
import { trustedClientIp } from "@/shared/lib/client-ip";
import { isRetryableStatus } from "@/shared/lib/http-status";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";

const REFRESH_TIMEOUT_MS = 5_000;

const REFRESH_RETENTION_MS = 2_000;

export interface AuthTokens {
  readonly access_token: string;
  readonly refresh_token: string;
}

export type RefreshResult =
  | { status: "ok"; tokens: AuthTokens }
  | { status: "rejected" }
  | { status: "unavailable" }
  | { status: "invalid" };

const inFlight = new Map<string, Promise<RefreshResult>>();
const issued = new Map<string, AuthTokens>();

export function refreshAuthTokens(
  refreshToken: string,
  requestHeaders: Headers,
): Promise<RefreshResult> {
  const tokens = issued.get(refreshToken);

  if (tokens) return Promise.resolve({ status: "ok", tokens });

  const running = inFlight.get(refreshToken);

  if (running) return running;

  const attempt = requestRefresh(refreshToken, trustedClientIp(requestHeaders))
    .then((result) => {
      if (result.status === "ok") retainIssued(refreshToken, result.tokens);

      return result;
    })
    .finally(() => {
      inFlight.delete(refreshToken);
    });

  inFlight.set(refreshToken, attempt);

  return attempt;
}

function retainIssued(refreshToken: string, tokens: AuthTokens): void {
  issued.set(refreshToken, tokens);

  const expiry = setTimeout(() => issued.delete(refreshToken), REFRESH_RETENTION_MS);

  expiry.unref?.();
}

export function forgetIssuedTokens(refreshToken: string | undefined): void {
  if (!refreshToken) return;

  issued.delete(refreshToken);

  for (const [presented, tokens] of issued) {
    if (tokens.refresh_token === refreshToken) issued.delete(presented);
  }
}

async function requestRefresh(
  refreshToken: string,
  clientIp: string | null,
): Promise<RefreshResult> {
  let response: Response;

  try {
    response = await fetch(`${apiUrl()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });
  } catch {
    return { status: "unavailable" };
  }

  if (isRetryableStatus(response.status)) return { status: "unavailable" };

  if (!response.ok) return { status: "rejected" };

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    return { status: "invalid" };
  }

  const tokens = unwrapTokens(payload);

  if (!tokens?.access_token || !tokens.refresh_token) return { status: "invalid" };

  return {
    status: "ok",
    tokens: { access_token: tokens.access_token, refresh_token: tokens.refresh_token },
  };
}

function unwrapTokens(payload: unknown): Partial<AuthTokens> | null {
  if (!payload || typeof payload !== "object") return null;

  const envelope = payload as { data?: unknown };

  if (envelope.data && typeof envelope.data === "object") {
    return envelope.data as Partial<AuthTokens>;
  }

  return payload as Partial<AuthTokens>;
}

export function setAuthCookies(response: NextResponse, tokens: AuthTokens): void {
  response.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, tokens.access_token, cookieOptions);
  response.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, tokens.refresh_token, cookieOptions);
}

export function clearAuthCookies(
  response: NextResponse,
  refreshToken: string | undefined
): void {
  forgetIssuedTokens(refreshToken);

  response.cookies.delete(COOKIE_NAMES.ACCESS_TOKEN);
  response.cookies.delete(COOKIE_NAMES.REFRESH_TOKEN);
  response.cookies.delete(COOKIE_NAMES.SESSION_RETRY);
}

export function clearAccessCookie(response: NextResponse): void {
  response.cookies.delete(COOKIE_NAMES.ACCESS_TOKEN);
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";
import {
  clearAccessCookie,
  clearAuthCookies,
  refreshAuthTokens,
  setAuthCookies,
} from "@/shared/lib/auth-tokens";
import { safeNext, SESSION_UNAVAILABLE_ROUTE } from "@/shared/lib/routes";

const RETRY_WINDOW_SECONDS = 15;

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.url));
}

function endSession(request: NextRequest, refreshToken: string | undefined): NextResponse {
  const response = redirectTo(request, "/login");
  clearAuthCookies(response, refreshToken);
  return response;
}

function dropAccessTokenTo(request: NextRequest, path: string): NextResponse {
  const response = redirectTo(request, path);
  clearAccessCookie(response);
  return response;
}

function dropAccessToken(request: NextRequest): NextResponse {
  return dropAccessTokenTo(request, "/login");
}

export async function GET(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return dropAccessToken(request);
  }

  const store = await cookies();
  const refreshToken = store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;

  if (!refreshToken) return endSession(request, refreshToken);

  if (store.has(COOKIE_NAMES.SESSION_RETRY)) return dropAccessToken(request);

  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const result = await refreshAuthTokens(refreshToken, request.headers);

  if (result.status === "ok") {
    const response = redirectTo(request, next);
    setAuthCookies(response, result.tokens);
    response.cookies.set(COOKIE_NAMES.SESSION_RETRY, "1", {
      ...cookieOptions,
      maxAge: RETRY_WINDOW_SECONDS,
    });
    return response;
  }

  if (result.status === "unavailable" || result.status === "invalid") {
    return dropAccessTokenTo(
      request,
      `${SESSION_UNAVAILABLE_ROUTE}?next=${encodeURIComponent(next)}`
    );
  }

  return endSession(request, refreshToken);
}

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
import { isPrivateRoute } from "@/shared/lib/routes";

const FALLBACK_ROUTE = "/dashboard";

const RETRY_WINDOW_SECONDS = 15;

function safeNext(raw: string | null): string {
  if (!raw?.startsWith("/")) return FALLBACK_ROUTE;

  const [pathname] = raw.split(/[?#]/);

  return isPrivateRoute(pathname) ? raw : FALLBACK_ROUTE;
}

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.url));
}

function endSession(request: NextRequest): NextResponse {
  const response = redirectTo(request, "/login");
  clearAuthCookies(response);
  return response;
}

function dropAccessToken(request: NextRequest): NextResponse {
  const response = redirectTo(request, "/login");
  clearAccessCookie(response);
  return response;
}

export async function GET(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return dropAccessToken(request);
  }

  const store = await cookies();
  const refreshToken = store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;

  if (!refreshToken) return endSession(request);

  if (store.has(COOKIE_NAMES.SESSION_RETRY)) return dropAccessToken(request);

  const result = await refreshAuthTokens(refreshToken);

  if (result.status === "ok") {
    const response = redirectTo(
      request,
      safeNext(request.nextUrl.searchParams.get("next"))
    );
    setAuthCookies(response, result.tokens);
    response.cookies.set(COOKIE_NAMES.SESSION_RETRY, "1", {
      ...cookieOptions,
      maxAge: RETRY_WINDOW_SECONDS,
    });
    return response;
  }

  if (result.status === "unavailable" || result.status === "invalid") {
    return dropAccessToken(request);
  }

  return endSession(request);
}

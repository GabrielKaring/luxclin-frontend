import "server-only";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES } from "@/shared/lib/session";
import { clearAuthCookies, refreshAuthTokens, setAuthCookies } from "@/shared/lib/auth-tokens";
import {
  isAuthRoute,
  isPrivateRoute,
  PATHNAME_HEADER,
  requestedPath,
  SESSION_UNAVAILABLE_ROUTE,
} from "@/shared/lib/routes";

// ============================================================================
// FUNÇÕES AUXILIARES
// ============================================================================

function shouldSkipMiddleware(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  );
}

// ============================================================================
// HELPERS DE REDIRECT
// ============================================================================

function forward(request: NextRequest): NextResponse {
  const headers = new Headers(request.headers);
  headers.set(
    PATHNAME_HEADER,
    requestedPath(request.nextUrl.pathname, request.nextUrl.search)
  );

  return NextResponse.next({ request: { headers } });
}

function redirectToLogin(
  request: NextRequest,
  refreshToken: string | undefined
): NextResponse {
  const response = NextResponse.redirect(new URL("/login", request.url));
  clearAuthCookies(response, refreshToken);
  return response;
}

function redirectToSessionUnavailable(request: NextRequest): NextResponse {
  const next = requestedPath(request.nextUrl.pathname, request.nextUrl.search);
  const destination = `${SESSION_UNAVAILABLE_ROUTE}?next=${encodeURIComponent(next)}`;

  return NextResponse.redirect(new URL(destination, request.url));
}

// ============================================================================
// SESSION CONTEXT — estado lido dos cookies uma única vez por request
// ============================================================================

interface SessionContext {
  accessToken: string | undefined;
  refreshToken: string | undefined;
  pathname: string;
  isAuth: boolean;
  isPrivate: boolean;
}

function readSessionFromCookies(request: NextRequest): SessionContext {
  const { pathname } = request.nextUrl;
  return {
    accessToken: request.cookies.get(COOKIE_NAMES.ACCESS_TOKEN)?.value,
    refreshToken: request.cookies.get(COOKIE_NAMES.REFRESH_TOKEN)?.value,
    pathname,
    isAuth: isAuthRoute(pathname),
    isPrivate: isPrivateRoute(pathname),
  };
}

// ============================================================================
// CASO 1: Não autenticado (sem access_token)
// ============================================================================

async function handleUnauthenticated(
  request: NextRequest,
  session: SessionContext
): Promise<NextResponse> {
  const { refreshToken, isPrivate } = session;

  if (refreshToken && isPrivate) {
    const result = await refreshAuthTokens(refreshToken);

    if (result.status === "ok") {
      const response = NextResponse.redirect(request.url);
      setAuthCookies(response, result.tokens);
      return response;
    }

    if (result.status === "unavailable" || result.status === "invalid") {
      return redirectToSessionUnavailable(request);
    }
  }

  if (isPrivate) {
    return redirectToLogin(request, refreshToken);
  }

  return forward(request);
}

// ============================================================================
// CASO 2: Autenticado
// ============================================================================

function handleAuthenticated(
  request: NextRequest,
  session: SessionContext
): NextResponse {
  if (session.isAuth) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return forward(request);
}


// ============================================================================
// PROXY PRINCIPAL
// ============================================================================

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (shouldSkipMiddleware(pathname)) return NextResponse.next();

  const session = readSessionFromCookies(request);

  if (!session.accessToken) {
    return handleUnauthenticated(request, session);
  }

  return handleAuthenticated(request, session);
}

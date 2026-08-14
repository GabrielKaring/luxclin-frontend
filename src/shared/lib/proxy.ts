import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES } from "@/shared/lib/session";
import { clearAuthCookies, refreshAuthTokens, setAuthCookies } from "@/shared/lib/auth-tokens";

// ============================================================================
// CONFIGURAÇÃO DE ROTAS
// ============================================================================

const AUTH_ROUTES = ["/login", "/register", "/set-password"];

const PRIVATE_ROUTE_PREFIXES = [
  "/dashboard",
  "/appointments",
  "/patients",
  "/professionals",
  "/rooms",
  "/equipment",
  "/procedures",
  "/financial",
  "/settings",
  "/portal",
];

// ============================================================================
// FUNÇÕES AUXILIARES
// ============================================================================

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route));
}

export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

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

function redirectToLogin(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL("/login", request.url));
  clearAuthCookies(response);
  return response;
}

function redirectToLoginKeepingSession(request: NextRequest): NextResponse {
  return NextResponse.redirect(new URL("/login", request.url));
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

    if (result.status === "unavailable") {
      return redirectToLoginKeepingSession(request);
    }
  }

  if (isPrivate) {
    return redirectToLogin(request);
  }

  return NextResponse.next();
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

  return NextResponse.next();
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

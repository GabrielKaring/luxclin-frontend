import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";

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

function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function shouldSkipMiddleware(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  );
}

async function tryRefreshToken(
  refreshToken: string
): Promise<{ access_token: string; refresh_token: string } | null> {
  try {
    const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
    const response = await fetch(
      `${API_URL}/api/v1/auth/refresh`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      }
    );

    if (!response.ok) return null;

    const json = await response.json();
    const data = json?.data ?? json;

    if (!data?.access_token || !data?.refresh_token) return null;

    return { access_token: data.access_token, refresh_token: data.refresh_token };
  } catch {
    return null;
  }
}

// ============================================================================
// HELPERS DE COOKIES
// ============================================================================

function setAuthCookies(
  response: NextResponse,
  tokens: { access_token: string; refresh_token: string }
): void {
  response.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, tokens.access_token, cookieOptions);
  response.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, tokens.refresh_token, cookieOptions);
}

function clearAuthCookies(response: NextResponse): void {
  response.cookies.delete(COOKIE_NAMES.ACCESS_TOKEN);
  response.cookies.delete(COOKIE_NAMES.REFRESH_TOKEN);
}

function redirectToLogin(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL("/login", request.url));
  clearAuthCookies(response);
  return response;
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
    const newTokens = await tryRefreshToken(refreshToken);

    if (newTokens) {
      const response = NextResponse.redirect(request.url);
      setAuthCookies(response, newTokens);
      return response;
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

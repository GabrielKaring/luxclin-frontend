import "server-only";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAMES } from "@/shared/lib/session";
import {
  CONTENT_SECURITY_POLICY_HEADER,
  contentSecurityPolicy,
  generateNonce,
  NONCE_HEADER,
} from "@/shared/lib/content-security-policy";
import { clearAuthCookies, refreshAuthTokens, setAuthCookies } from "@/shared/lib/auth-tokens";
import {
  isAuthRoute,
  isPrivateRoute,
  PATHNAME_HEADER,
  requestedPath,
  SESSION_UNAVAILABLE_ROUTE,
} from "@/shared/lib/routes";

const STATIC_FILE_EXTENSION =
  /\.(?:ico|png|jpe?g|gif|webp|avif|svg|woff2?|ttf|otf|txt|xml|webmanifest|map)$/i;

function shouldSkipMiddleware(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    STATIC_FILE_EXTENSION.test(pathname)
  );
}

interface PagePolicy {
  nonce: string;
  header: string;
}

function headersWithPolicy(request: NextRequest, policy: PagePolicy): Headers {
  const headers = new Headers(request.headers);
  headers.set(NONCE_HEADER, policy.nonce);
  headers.set(CONTENT_SECURITY_POLICY_HEADER, policy.header);
  return headers;
}

function forward(request: NextRequest, policy: PagePolicy): NextResponse {
  const headers = headersWithPolicy(request, policy);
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

async function handleUnauthenticated(
  request: NextRequest,
  session: SessionContext,
  policy: PagePolicy
): Promise<NextResponse> {
  const { refreshToken, isPrivate } = session;

  if (refreshToken && isPrivate) {
    const result = await refreshAuthTokens(refreshToken, request.headers);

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

  return forward(request, policy);
}

function handleAuthenticated(
  request: NextRequest,
  session: SessionContext,
  policy: PagePolicy
): NextResponse {
  if (session.isAuth) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return forward(request, policy);
}

async function route(request: NextRequest, policy: PagePolicy): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (shouldSkipMiddleware(pathname)) {
    return NextResponse.next({ request: { headers: headersWithPolicy(request, policy) } });
  }

  const session = readSessionFromCookies(request);

  if (!session.accessToken) {
    return handleUnauthenticated(request, session, policy);
  }

  return handleAuthenticated(request, session, policy);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const nonce = generateNonce();
  const policy: PagePolicy = { nonce, header: contentSecurityPolicy(nonce) };

  const response = await route(request, policy);
  response.headers.set(CONTENT_SECURITY_POLICY_HEADER, policy.header);
  return response;
}

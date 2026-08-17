export const PATHNAME_HEADER = "x-pathname";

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

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route));
}

export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export const SESSION_UNAVAILABLE_ROUTE = "/session-unavailable";

const FALLBACK_ROUTE = "/dashboard";

export function safeNext(raw: string | null): string {
  if (!raw?.startsWith("/")) return FALLBACK_ROUTE;

  const [pathname] = raw.split(/[?#]/);

  return isPrivateRoute(pathname) ? raw : FALLBACK_ROUTE;
}

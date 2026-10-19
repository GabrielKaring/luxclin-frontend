export const PATHNAME_HEADER = "x-pathname";

const AUTH_ROUTES = ["/login", "/register", "/set-password"];

export const ONBOARDING_ROUTE = "/onboarding";

const PRIVATE_ROUTE_PREFIXES = [
  "/dashboard",
  "/appointments",
  "/patients",
  "/professionals",
  "/rooms",
  "/equipment",
  "/procedures",
  "/financial",
  "/analytics",
  "/settings",
  "/billing",
  "/portal",
];

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname.startsWith(route));
}

export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export const SESSION_UNAVAILABLE_ROUTE = "/session-unavailable";

export function requestedPath(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete("_rsc");

  const query = params.toString();

  return pathname + (query ? `?${query}` : "");
}

const FALLBACK_ROUTE = "/dashboard";

export function safeNext(raw: string | null): string {
  if (!raw?.startsWith("/")) return FALLBACK_ROUTE;

  const [pathname] = raw.split(/[?#]/);

  const allowed = isPrivateRoute(pathname) || pathname === ONBOARDING_ROUTE;

  return allowed ? raw : FALLBACK_ROUTE;
}

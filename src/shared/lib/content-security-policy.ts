import "server-only";

export const NONCE_HEADER = "x-nonce";
export const CONTENT_SECURITY_POLICY_HEADER = "Content-Security-Policy";

const OBJECT_STORAGE_ORIGIN = "https://*.r2.cloudflarestorage.com";
const NONCE_BYTES = 16;

export interface ContentSecurityPolicySources {
  nonce: string;
  development: boolean;
  apiUrl?: string;
  realtimeHost?: string;
  realtimePort?: string;
  realtimeScheme?: string;
}

function originOf(url: string | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;

  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

function realtimeOrigin(
  host: string | undefined,
  port: string | undefined,
  scheme: string | undefined
): string | null {
  const trimmedHost = host?.trim();
  if (!trimmedHost) return null;

  const protocol = (scheme?.trim() || "https") === "https" ? "wss" : "ws";
  const numericPort = Number(port) || undefined;

  return numericPort ? `${protocol}://${trimmedHost}:${numericPort}` : `${protocol}://${trimmedHost}`;
}

function present(sources: (string | null)[]): string[] {
  return sources.filter((source): source is string => source !== null);
}

export function buildContentSecurityPolicy(sources: Readonly<ContentSecurityPolicySources>): string {
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    [
      "script-src",
      "'self'",
      `'nonce-${sources.nonce}'`,
      "'strict-dynamic'",
      ...(sources.development ? ["'unsafe-eval'"] : []),
    ],
    ["style-src", "'self'", "'unsafe-inline'"],
    [
      "img-src",
      "'self'",
      "blob:",
      "data:",
      ...present([sources.development ? originOf(sources.apiUrl) : null, OBJECT_STORAGE_ORIGIN]),
    ],
    ["font-src", "'self'"],
    [
      "connect-src",
      "'self'",
      ...present([realtimeOrigin(sources.realtimeHost, sources.realtimePort, sources.realtimeScheme)]),
    ],
    ["frame-ancestors", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["object-src", "'none'"],
  ];

  return directives.map((directive) => directive.join(" ")).join("; ");
}

export function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  return btoa(String.fromCodePoint(...bytes));
}

export function contentSecurityPolicy(nonce: string): string {
  return buildContentSecurityPolicy({
    nonce,
    development: process.env.NODE_ENV === "development",
    apiUrl: process.env.API_URL,
    realtimeHost: process.env.NEXT_PUBLIC_REVERB_HOST,
    realtimePort: process.env.NEXT_PUBLIC_REVERB_PORT,
    realtimeScheme: process.env.NEXT_PUBLIC_REVERB_SCHEME,
  });
}

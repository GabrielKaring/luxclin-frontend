import * as Sentry from "@sentry/nextjs";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { API_UNAVAILABLE_MESSAGE } from "@/shared/lib/api-unavailable";
import { apiUrl } from "@/shared/lib/api-url";
import { trustedClientIp } from "@/shared/lib/client-ip";
import { COOKIE_NAMES } from "@/shared/lib/session";

const API_RESPONSE_TIMEOUT_MS = 50_000;

type StreamingRequestInit = RequestInit & { duplex: "half" };

const CLIENT_CONTROLLED_HEADERS = [
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-port",
  "x-forwarded-prefix",
  "x-forwarded-proto",
  "x-real-ip",
  "cf-connecting-ip",
  "true-client-ip",
  "x-client-ip",
  "x-cluster-client-ip",
  "fastly-client-ip",
];

const ALLOWED_PATH_PREFIX = ["api", "v1"];

const TRAVERSAL_SEGMENTS = new Set(["", ".", ".."]);

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const LOG_UNSAFE_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

function isAllowedPath(path: string[]): boolean {
  return (
    path.length > ALLOWED_PATH_PREFIX.length &&
    ALLOWED_PATH_PREFIX.every((segment, index) => path[index] === segment) &&
    !path.some((segment) => TRAVERSAL_SEGMENTS.has(segment))
  );
}

function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function isSameOriginWrite(req: NextRequest): boolean {
  const fetchSite = req.headers.get("sec-fetch-site");

  if (fetchSite !== null) return fetchSite === "same-origin";

  const origin = req.headers.get("origin");

  if (origin === null) return false;

  return originHost(origin) === (req.headers.get("host") ?? req.nextUrl.host);
}

function loggable(value: string): string {
  return value.replace(LOG_UNSAFE_CHARACTERS, (char) => encodeURIComponent(char));
}

function failureCause(error: unknown): string {
  const cause = error instanceof Error ? error.cause : undefined;

  if (cause instanceof Error) {
    return (cause as NodeJS.ErrnoException).code ?? cause.message;
  }

  return error instanceof Error ? error.message : String(error);
}

function reportApiUnavailable(method: string, cause: string): void {
  Sentry.withScope((scope) => {
    scope.setTags({ method, cause });
    scope.addEventProcessor((event) => ({
      ...event,
      request: { method },
      transaction: undefined,
    }));
    Sentry.captureMessage("Proxy sem resposta da API", "error");
  });
}

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;

  if (!isAllowedPath(path)) {
    return new NextResponse(null, { status: 404 });
  }

  if (WRITE_METHODS.has(req.method) && !isSameOriginWrite(req)) {
    return new NextResponse(null, { status: 403 });
  }

  const targetUrl = `${apiUrl()}/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

  const store = await cookies();
  const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

  const clientIp = trustedClientIp(req.headers);

  const headers = new Headers(req.headers);
  headers.delete("host");

  for (const header of CLIENT_CONTROLLED_HEADERS) {
    headers.delete(header);
  }

  if (clientIp) {
    headers.set("x-forwarded-for", clientIp);
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const timeout = new AbortController();
  const timer = setTimeout(
    () => timeout.abort(new Error(`sem resposta em ${API_RESPONSE_TIMEOUT_MS} ms`)),
    API_RESPONSE_TIMEOUT_MS,
  );

  const init: StreamingRequestInit = {
    method: req.method,
    headers,
    body: req.method !== "GET" && req.method !== "HEAD" ? req.body : undefined,
    duplex: "half",
    signal: timeout.signal,
  };

  let response: Response;

  try {
    response = await fetch(targetUrl, init);
  } catch (error) {
    reportApiUnavailable(req.method, failureCause(error));
    console.error(
      `[proxy] falha ao chamar a API em ${req.method} /${loggable(path.join("/"))}: ${loggable(failureCause(error))}`,
    );

    return NextResponse.json(
      {
        error: true,
        code: "API_UNAVAILABLE",
        message: API_UNAVAILABLE_MESSAGE,
      },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }

  return new NextResponse(response.body, {
    status: response.status,
    headers: response.headers,
  });
}

export {
  handler as DELETE,
  handler as GET,
  handler as PATCH,
  handler as POST,
  handler as PUT,
};

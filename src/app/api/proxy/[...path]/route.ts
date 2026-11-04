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

const LOG_UNSAFE_CHARACTERS = /[\p{Cc}\p{Zl}\p{Zp}]/gu;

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

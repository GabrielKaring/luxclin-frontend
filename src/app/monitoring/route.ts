import { NextRequest, NextResponse } from "next/server";

const MAX_ENVELOPE_BYTES = 1024 * 1024;

const INGEST_TIMEOUT_MS = 5_000;

const INGEST_RESPONSE_HEADERS = ["retry-after", "x-sentry-rate-limits"];

interface SentryProject {
  host: string;
  projectId: string;
}

function parseDsn(dsn: unknown): SentryProject | null {
  if (typeof dsn !== "string") return null;

  let url: URL;

  try {
    url = new URL(dsn);
  } catch {
    return null;
  }

  const projectId = url.pathname.split("/").filter(Boolean).at(-1);

  if (!url.host || !projectId) return null;

  return { host: url.host, projectId };
}

function envelopeDsn(envelope: Uint8Array): unknown {
  const [headerLine] = new TextDecoder().decode(envelope).split("\n", 1);

  try {
    const header: unknown = JSON.parse(headerLine);

    return header && typeof header === "object" ? (header as { dsn?: unknown }).dsn : undefined;
  } catch {
    return undefined;
  }
}

async function readEnvelope(request: NextRequest): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  for (;;) {
    const { done, value } = await reader.read();

    if (done) break;

    size += value.byteLength;

    if (size > MAX_ENVELOPE_BYTES) {
      await reader.cancel();
      return null;
    }

    chunks.push(value);
  }

  const envelope = new Uint8Array(size);
  let offset = 0;

  for (const chunk of chunks) {
    envelope.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return envelope;
}

function ingestHeaders(response: Response): Headers {
  const headers = new Headers();

  for (const name of INGEST_RESPONSE_HEADERS) {
    const value = response.headers.get(name);

    if (value !== null) headers.set(name, value);
  }

  return headers;
}

function rejected(): NextResponse {
  return new NextResponse(null, { status: 400 });
}

export async function POST(request: NextRequest) {
  const configured = parseDsn(process.env.NEXT_PUBLIC_SENTRY_DSN?.trim());

  if (!configured) return rejected();

  const envelope = await readEnvelope(request);

  if (!envelope) return new NextResponse(null, { status: 413 });

  const target = parseDsn(envelopeDsn(envelope));

  if (target?.host !== configured.host || target.projectId !== configured.projectId) {
    return rejected();
  }

  let response: Response;

  try {
    response = await fetch(`https://${configured.host}/api/${configured.projectId}/envelope/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: envelope,
      signal: AbortSignal.timeout(INGEST_TIMEOUT_MS),
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }

  return new NextResponse(response.body, {
    status: response.status,
    headers: ingestHeaders(response),
  });
}

/** @jest-environment node */

import { NextRequest } from "next/server";

const ORIGINAL_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const PROJECT_DSN = "https://chavepublica@o1.ingest.us.sentry.io/2";
const PROJECT_INGEST = "https://o1.ingest.us.sentry.io/api/2/envelope/";
const ONE_MEBIBYTE = 1024 * 1024;

const ENVELOPE_HEADER = JSON.stringify({ dsn: PROJECT_DSN });

function envelopeOfSize(bytes: number): string {
  return `${ENVELOPE_HEADER}\n${"x".repeat(bytes - ENVELOPE_HEADER.length - 1)}`;
}

let forwarded: { url: string; body: string }[];

beforeEach(() => {
  process.env.NEXT_PUBLIC_SENTRY_DSN = PROJECT_DSN;
  jest.resetModules();
  forwarded = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    forwarded.push({ url: String(input), body: await new Response(init?.body).text() });
    return new Response(null, { status: 200 });
  }) as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(() => {
  if (ORIGINAL_DSN === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
  else process.env.NEXT_PUBLIC_SENTRY_DSN = ORIGINAL_DSN;
});

async function tunnel(body: BodyInit) {
  const { POST } = await import("./route");
  const init = { method: "POST", body, duplex: "half" } as RequestInit;
  return POST(new NextRequest("http://app.test/monitoring", init as ConstructorParameters<typeof NextRequest>[1]));
}

describe("túnel do Sentry em /monitoring diante do ingest", () => {
  test("ingest que não responde dentro do prazo vira 502", async () => {
    jest
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => AbortSignal.abort(new DOMException("prazo esgotado", "TimeoutError")));
    globalThis.fetch = jest.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.signal?.aborted) throw init.signal.reason;
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    const response = await tunnel(envelopeOfSize(1024));

    expect(response.status).toBe(502);
  });

  test("repassa o status, o Retry-After e o X-Sentry-Rate-Limits do ingest", async () => {
    globalThis.fetch = jest.fn(
      async () =>
        new Response(null, {
          status: 429,
          headers: { "Retry-After": "60", "X-Sentry-Rate-Limits": "60:error:organization" },
        }),
    ) as typeof fetch;

    const response = await tunnel(envelopeOfSize(1024));

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("x-sentry-rate-limits")).toBe("60:error:organization");
  });
});

describe("túnel do Sentry em /monitoring diante do tamanho do corpo", () => {
  test("encaminha envelope de até 1 MiB", async () => {
    const body = envelopeOfSize(ONE_MEBIBYTE);

    const response = await tunnel(body);

    expect(response.status).toBe(200);
    expect(forwarded).toEqual([{ url: PROJECT_INGEST, body }]);
  });

  test("responde 413 ao corpo acima de 1 MiB sem encaminhar e sem ler o corpo inteiro", async () => {
    const encoder = new TextEncoder();
    const chunk = encoder.encode("x".repeat(64 * 1024));
    const total = 8 * ONE_MEBIBYTE;
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const header = encoder.encode(`${ENVELOPE_HEADER}\n`);
        pulled += header.length;
        controller.enqueue(header);
      },
      pull(controller) {
        if (pulled >= total) {
          controller.close();
          return;
        }
        pulled += chunk.length;
        controller.enqueue(chunk);
      },
    });

    const response = await tunnel(body);

    expect(response.status).toBe(413);
    expect(forwarded).toEqual([]);
    expect(pulled).toBeLessThan(total);
  });
});

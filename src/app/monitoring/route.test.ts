/** @jest-environment node */

import { NextRequest } from "next/server";

const ORIGINAL_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
const PROJECT_DSN = "https://chavepublica@o1.ingest.us.sentry.io/2";
const PROJECT_INGEST = "https://o1.ingest.us.sentry.io/api/2/envelope/";

function envelope(header: Record<string, unknown>): string {
  return [JSON.stringify(header), JSON.stringify({ type: "event" }), JSON.stringify({ message: "falhou" })].join("\n");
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

afterAll(() => {
  if (ORIGINAL_DSN === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
  else process.env.NEXT_PUBLIC_SENTRY_DSN = ORIGINAL_DSN;
});

async function tunnel(body: string) {
  const { POST } = await import("./route");
  return POST(new NextRequest("http://app.test/monitoring", { method: "POST", body }));
}

describe("túnel do Sentry em /monitoring", () => {
  test("encaminha ao ingest do projeto o envelope cujo DSN tem o host e o projeto do NEXT_PUBLIC_SENTRY_DSN", async () => {
    const body = envelope({ event_id: "9ec79c33ec9942ab8353589fcb2e04dc", dsn: PROJECT_DSN });

    const response = await tunnel(body);

    expect(response.status).toBe(200);
    expect(forwarded).toEqual([{ url: PROJECT_INGEST, body }]);
  });

  test.each([
    ["DSN de outro host", envelope({ dsn: "https://chavepublica@o9.ingest.us.sentry.io/2" }), PROJECT_DSN],
    ["DSN com o host do projeto como prefixo", envelope({ dsn: "https://chavepublica@o1.ingest.us.sentry.io.evil.test/2" }), PROJECT_DSN],
    ["DSN de outro projeto no mesmo host", envelope({ dsn: "https://chavepublica@o1.ingest.us.sentry.io/3" }), PROJECT_DSN],
    ["envelope sem DSN", envelope({ event_id: "9ec79c33ec9942ab8353589fcb2e04dc" }), PROJECT_DSN],
    ["corpo que não é envelope", "lixo", PROJECT_DSN],
    ["DSN do projeto com o túnel sem NEXT_PUBLIC_SENTRY_DSN", envelope({ dsn: PROJECT_DSN }), undefined],
  ])("responde 400 sem encaminhar: %s", async (_label, body, configuredDsn) => {
    if (configuredDsn === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;

    const response = await tunnel(body);

    expect(response.status).toBe(400);
    expect(forwarded).toEqual([]);
  });
});

/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

const ORIGINAL_API_URL = process.env.API_URL;

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) =>
    String(input) === "http://api.test/api/v1/patients?q=ana"
      ? new Response(JSON.stringify({ data: [] }), { status: 200 })
      : new Response(null, { status: 404 }),
  ) as typeof fetch;
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

test("encaminha a chamada do navegador para a API do API_URL com o caminho e a query", async () => {
  const { GET } = await import("./route");
  const request = new NextRequest("http://app.test/api/proxy/api/v1/patients?q=ana", {
    headers: { "x-forwarded-for": "203.0.113.7" },
  });

  const response = await GET(request, { params: Promise.resolve({ path: ["api", "v1", "patients"] }) });

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ data: [] });
});

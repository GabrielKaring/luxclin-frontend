/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "refresh_token" ? { value: "R0" } : undefined),
  }),
}));

const ORIGINAL_API_URL = process.env.API_URL;

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

test("renova a sessão enviando à API o hop confiável do X-Forwarded-For da requisição", async () => {
  const forwarded: (string | null)[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) !== "http://api.test/api/v1/auth/refresh") return new Response(null, { status: 404 });
    forwarded.push(new Headers(init?.headers).get("x-forwarded-for"));
    return new Response(JSON.stringify({ data: { access_token: "A1", refresh_token: "R1" } }), { status: 200 });
  }) as typeof fetch;
  const { POST } = await import("./route");

  const response = await POST(
    new NextRequest("http://app.test/api/auth/refresh-token", {
      method: "POST",
      headers: { "x-forwarded-for": "198.51.100.9, 203.0.113.7" },
    }),
  );

  expect(response.status).toBe(200);
  expect(forwarded).toEqual(["203.0.113.7"]);
});

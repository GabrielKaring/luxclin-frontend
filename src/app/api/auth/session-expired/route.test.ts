/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "refresh_token" ? { value: "R0" } : undefined),
    has: () => false,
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

test("renova a sessão expirada enviando à API o hop confiável do X-Forwarded-For da requisição", async () => {
  const forwarded: (string | null)[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) !== "http://api.test/api/v1/auth/refresh") return new Response(null, { status: 404 });
    forwarded.push(new Headers(init?.headers).get("x-forwarded-for"));
    return new Response(JSON.stringify({ data: { access_token: "A1", refresh_token: "R1" } }), { status: 200 });
  }) as typeof fetch;
  const { GET } = await import("./route");

  const response = await GET(
    new NextRequest("http://app.test/api/auth/session-expired?next=%2Fpatients", {
      headers: { "x-forwarded-for": "198.51.100.9, 203.0.113.7" },
    }),
  );

  expect(response.headers.get("location")).toBe("http://app.test/patients");
  expect(forwarded).toEqual(["203.0.113.7"]);
});

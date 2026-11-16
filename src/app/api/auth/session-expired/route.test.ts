/** @jest-environment node */

import { NextRequest } from "next/server";

let mockRefreshToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "refresh_token" && mockRefreshToken !== undefined
        ? { value: mockRefreshToken }
        : undefined,
    has: () => false,
  }),
}));

const ORIGINAL_API_URL = process.env.API_URL;

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  mockRefreshToken = "R0";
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

  expect(response.headers.get("location")).toBe("/patients");
  expect(forwarded).toEqual(["203.0.113.7"]);
});

describe("redirecionamento atrás do proxy, com a URL interna do container", () => {
  const INTERNAL_URL =
    "http://0.0.0.0:3000/api/auth/session-expired?next=/dashboard";

  function refreshAnswering(status: number, body: unknown = null) {
    globalThis.fetch = jest.fn(
      async () =>
        new Response(body === null ? null : JSON.stringify(body), { status }),
    ) as typeof fetch;
  }

  test.each<{
    ramo: string;
    headers: Record<string, string>;
    setup: () => void;
    location: string;
  }>([
    {
      ramo: "refresh renovado",
      headers: {},
      setup: () =>
        refreshAnswering(200, {
          data: { access_token: "A1", refresh_token: "R1" },
        }),
      location: "/dashboard",
    },
    {
      ramo: "sem refresh_token",
      headers: {},
      setup: () => {
        mockRefreshToken = undefined;
        refreshAnswering(500);
      },
      location: "/login",
    },
    {
      ramo: "navegação cross-site",
      headers: { "sec-fetch-site": "cross-site" },
      setup: () => refreshAnswering(500),
      location: "/login",
    },
    {
      ramo: "API de sessão indisponível",
      headers: {},
      setup: () => refreshAnswering(503),
      location: "/session-unavailable?next=%2Fdashboard",
    },
  ])(
    "no ramo $ramo responde 307 com Location relativo $location, sem a origem interna",
    async ({ headers, setup, location }) => {
      setup();
      const { GET } = await import("./route");

      const response = await GET(
        new NextRequest(INTERNAL_URL, {
          headers: {
            host: "web.luxclin.app.br",
            "x-forwarded-proto": "https",
            ...headers,
          },
        }),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(location);
    },
  );
});

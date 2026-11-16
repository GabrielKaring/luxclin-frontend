/** @jest-environment node */

export {};

jest.mock("next/headers", () => ({
  cookies: async () => ({ set: jest.fn(), delete: jest.fn(), get: jest.fn() }),
  headers: async () => new Headers({ "x-forwarded-for": "198.51.100.9, 203.0.113.7" }),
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

test("abre a sessão do onboarding enviando à API o hop confiável do X-Forwarded-For da requisição", async () => {
  const forwarded: (string | null)[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) !== "http://api.test/api/v1/onboarding/session" || init?.method !== "POST") {
      return new Response(null, { status: 404 });
    }
    forwarded.push(new Headers(init.headers).get("x-forwarded-for"));
    return new Response(JSON.stringify({ data: { access_token: "A1", refresh_token: "R1" } }), { status: 200 });
  }) as typeof fetch;
  const { startOnboardingSessionAction } = await import(".");

  await expect(startOnboardingSessionAction("convite")).resolves.toEqual({ status: "ok" });
  expect(forwarded).toEqual(["203.0.113.7"]);
});

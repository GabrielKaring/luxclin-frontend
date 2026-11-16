/** @jest-environment node */

export {};

const ORIGINAL_API_URL = process.env.API_URL;

const BROWSER = new Headers({ "x-forwarded-for": "203.0.113.7" });

let calls: number;

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
  jest.useFakeTimers();
  calls = 0;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    if (String(input) !== "http://api.test/api/v1/auth/refresh") return new Response(null, { status: 404 });
    calls += 1;
    return new Response(JSON.stringify({ access_token: `A${calls}`, refresh_token: `R${calls}` }), { status: 200 });
  }) as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

describe("refreshAuthTokens", () => {
  test("o mesmo refresh token, simultâneo ou dentro de dois segundos, reaproveita os tokens emitidos sem nova chamada", async () => {
    const { refreshAuthTokens } = await import("./auth-tokens");
    const issued = { status: "ok", tokens: { access_token: "A1", refresh_token: "R1" } };

    await expect(Promise.all([refreshAuthTokens("R0", BROWSER), refreshAuthTokens("R0", BROWSER)])).resolves.toEqual([issued, issued]);
    jest.advanceTimersByTime(1_999);
    await expect(refreshAuthTokens("R0", BROWSER)).resolves.toEqual(issued);
    expect(calls).toBe(1);

    jest.advanceTimersByTime(1);
    await refreshAuthTokens("R0", BROWSER);
    expect(calls).toBe(2);
  });

  test("envia à API o hop confiável do X-Forwarded-For da requisição, e nenhum X-Forwarded-For quando ela não traz IP", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const forwarded: (string | null)[] = [];
    globalThis.fetch = jest.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      forwarded.push(new Headers(init?.headers).get("x-forwarded-for"));
      return new Response(JSON.stringify({ access_token: "A1", refresh_token: "R1" }), { status: 200 });
    }) as typeof fetch;
    const { refreshAuthTokens } = await import("./auth-tokens");

    await refreshAuthTokens("R0", new Headers({ "x-forwarded-for": "198.51.100.9, 203.0.113.7" }));
    await refreshAuthTokens("R9", new Headers());
    warn.mockRestore();

    expect(forwarded).toEqual(["203.0.113.7", null]);
  });
});

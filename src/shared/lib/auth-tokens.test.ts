/** @jest-environment node */

export {};

const ORIGINAL_API_URL = process.env.NEXT_PUBLIC_API_URL;

let calls: number;

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test";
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
  if (ORIGINAL_API_URL === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = ORIGINAL_API_URL;
});

describe("refreshAuthTokens", () => {
  test("o mesmo refresh token, simultâneo ou dentro de dois segundos, reaproveita os tokens emitidos sem nova chamada", async () => {
    const { refreshAuthTokens } = await import("./auth-tokens");
    const issued = { status: "ok", tokens: { access_token: "A1", refresh_token: "R1" } };

    await expect(Promise.all([refreshAuthTokens("R0"), refreshAuthTokens("R0")])).resolves.toEqual([issued, issued]);
    jest.advanceTimersByTime(1_999);
    await expect(refreshAuthTokens("R0")).resolves.toEqual(issued);
    expect(calls).toBe(1);

    jest.advanceTimersByTime(1);
    await refreshAuthTokens("R0");
    expect(calls).toBe(2);
  });
});

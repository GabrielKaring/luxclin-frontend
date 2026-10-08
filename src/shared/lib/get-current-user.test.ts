/** @jest-environment node */

jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

const ORIGINAL_API_URL = process.env.NEXT_PUBLIC_API_URL;

function backendMe(data: Record<string, unknown>) {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    if (String(input) !== "http://api.test/api/v1/me") return new Response(null, { status: 404 });
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as typeof fetch;
}

async function currentUser() {
  const { getCurrentUserResult } = await import("./get-current-user");
  const result = await getCurrentUserResult();
  if (result.status !== "ok") throw new Error(`status inesperado: ${result.status}`);
  return result.user;
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test";
  jest.resetModules();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = ORIGINAL_API_URL;
});

describe("getCurrentUserResult", () => {
  it.each([
    { when: "o /me traz a data", data: { setup_tour_completed_at: "2026-10-08T14:03:12.000000Z" }, expected: "2026-10-08T14:03:12.000000Z" },
    { when: "o /me não traz o campo", data: {}, expected: null },
  ])("expõe a conclusão do tour como $expected quando $when", async ({ data, expected }) => {
    backendMe({ name: "Ana", ...data });

    expect((await currentUser()).setupTourCompletedAt).toBe(expected);
  });
});

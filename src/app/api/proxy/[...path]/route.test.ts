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

describe("com a API inalcançável", () => {
  const API_UNAVAILABLE = {
    error: true,
    code: "API_UNAVAILABLE",
    message: "Não foi possível falar com o servidor. Tente novamente em instantes.",
  };

  async function postThroughProxy() {
    const { POST } = await import("./route");
    const request = new NextRequest("http://app.test/api/proxy/api/v1/patients?cpf=12345678900", {
      method: "POST",
      body: JSON.stringify({ name: "Ana" }),
      headers: { "x-forwarded-for": "203.0.113.7" },
    });
    return POST(request, { params: Promise.resolve({ path: ["api", "v1", "patients"] }) });
  }

  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  test("conexão recusada vira 502 API_UNAVAILABLE e loga método, caminho sem query e o código da causa", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("fetch failed", {
        cause: Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:80"), { code: "ECONNREFUSED" }),
      });
    }) as typeof fetch;

    const response = await postThroughProxy();

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual(API_UNAVAILABLE);
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(
      "[proxy] falha ao chamar a API em POST /api/v1/patients: ECONNREFUSED",
    );
  });

  test("falha sem causa vira o mesmo 502 e loga a mensagem do erro", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error("The operation was aborted due to timeout");
    }) as typeof fetch;

    const response = await postThroughProxy();

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual(API_UNAVAILABLE);
    expect(consoleError).toHaveBeenCalledWith(
      "[proxy] falha ao chamar a API em POST /api/v1/patients: The operation was aborted due to timeout",
    );
  });

  test("quebra de linha no caminho e na causa sai percent-codificada numa linha só, com o acento intacto", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error("ab");
    }) as typeof fetch;
    const { GET } = await import("./route");
    const request = new NextRequest("http://app.test/api/proxy/api/v1/x", {
      headers: { "x-forwarded-for": "203.0.113.7" },
    });

    await GET(request, { params: Promise.resolve({ path: ["api", "v1", "joão\n[proxy] forjada"] }) });

    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(
      "[proxy] falha ao chamar a API em GET /api/v1/joão%0A[proxy] forjada: a%E2%80%A8b",
    );
  });
});

test.each([
  [503, { error: true, code: "MAINTENANCE", message: "Em manutenção." }],
  [422, { error: true, code: "VALIDATION_ERROR", message: "Nome obrigatório." }],
])("erro %i respondido pela API é repassado com status e corpo intactos", async (status, body) => {
  globalThis.fetch = jest.fn(async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  const { GET } = await import("./route");
  const request = new NextRequest("http://app.test/api/proxy/api/v1/patients", {
    headers: { "x-forwarded-for": "203.0.113.7" },
  });

  const response = await GET(request, { params: Promise.resolve({ path: ["api", "v1", "patients"] }) });

  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toEqual(body);
});

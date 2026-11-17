/** @jest-environment node */

import * as Sentry from "@sentry/nextjs";
import type { ErrorEvent, NodeOptions } from "@sentry/nextjs";
import { NextRequest } from "next/server";
import { sentryPrivacyOptions } from "@/shared/lib/sentry-scrub";

type Envelope = Parameters<ReturnType<NonNullable<NodeOptions["transport"]>>["send"]>[0];

let mockAccessToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "access_token" && mockAccessToken ? { value: mockAccessToken } : undefined),
  }),
}));

const ORIGINAL_API_URL = process.env.API_URL;

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  mockAccessToken = undefined;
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

test("segmento com barra, interrogação ou cerquilha chega codificado à API e a query segue a do request", async () => {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) =>
    String(input) === "http://api.test/api/v1/files/a%2Fb%3Fc%23d?q=ana"
      ? new Response(JSON.stringify({ data: [] }), { status: 200 })
      : new Response(null, { status: 404 }),
  ) as typeof fetch;
  const { GET } = await import("./route");
  const request = new NextRequest("http://app.test/api/proxy/api/v1/files/a%2Fb%3Fc%23d?q=ana", {
    headers: { "x-forwarded-for": "203.0.113.7" },
  });

  const response = await GET(request, {
    params: Promise.resolve({ path: ["api", "v1", "files", "a/b?c#d"] }),
  });

  expect(response.status).toBe(200);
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
      headers: { "x-forwarded-for": "203.0.113.7", "sec-fetch-site": "same-origin" },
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

  describe("com o Sentry ligado", () => {
    let envelopes: Envelope[];

    let consoleWarn: jest.SpyInstance;

    beforeEach(() => {
      envelopes = [];
      consoleWarn = jest.spyOn(console, "warn").mockImplementation(() => {});
      Sentry.init({
        dsn: "https://chavepublica@o1.ingest.sentry.io/2",
        ...sentryPrivacyOptions,
        defaultIntegrations: false,
        integrations: [Sentry.requestDataIntegration()],
        transport: () => ({
          send: async (envelope: Envelope) => {
            envelopes.push(envelope);
            return {};
          },
          flush: async () => true,
        }),
      });
    });

    afterEach(async () => {
      await Sentry.close();
      consoleWarn.mockRestore();
    });

    function sentEvents(): ErrorEvent[] {
      return envelopes.flatMap((envelope) =>
        envelope[1].filter(([header]) => header.type === "event").map(([, payload]) => payload as ErrorEvent),
      );
    }

    test("conexão recusada vira um evento com método e causa, sem caminho, query, cookie ou authorization", async () => {
      globalThis.fetch = jest.fn(async () => {
        throw new TypeError("fetch failed", {
          cause: Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:80"), { code: "ECONNREFUSED" }),
        });
      }) as typeof fetch;
      const { POST } = await import("./route");
      const url = "http://app.test/api/proxy/api/v1/patients/884127?cpf=12345678900";
      const headers = {
        cookie: "luxclin_session=sessao-secreta",
        authorization: "Bearer segredo",
        "x-forwarded-for": "203.0.113.7",
        "sec-fetch-site": "same-origin",
      };

      const response = await Sentry.withIsolationScope(async (scope) => {
        scope.setSDKProcessingMetadata({
          normalizedRequest: { url, method: "POST", headers, query_string: "cpf=12345678900" },
        });
        return POST(new NextRequest(url, { method: "POST", body: "{}", headers }), {
          params: Promise.resolve({ path: ["api", "v1", "patients", "884127"] }),
        });
      });
      await Sentry.flush();

      expect(response.status).toBe(502);
      const events = sentEvents();
      expect(events).toHaveLength(1);
      expect(events[0].message).toBe("Proxy sem resposta da API");
      expect(events[0].level).toBe("error");
      expect(events[0].tags).toMatchObject({ method: "POST", cause: "ECONNREFUSED" });
      expect(events[0].request).toEqual({ method: "POST" });
      const serialized = JSON.stringify(events[0]);
      for (const leak of ["/api/v1/patients", "/884127", "cpf=", "sessao-secreta", "Bearer"]) {
        expect(serialized).not.toContain(leak);
      }
    });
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
      throw new Error("a\u2028b");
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

  describe("com a API sem responder", () => {
    let signal: AbortSignal | undefined;

    beforeEach(() => {
      jest.useFakeTimers();
      signal = undefined;
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test("cabeçalho que não chega em 50000 ms aborta a chamada e vira 502 API_UNAVAILABLE com o prazo no log", async () => {
      globalThis.fetch = jest.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            signal = init?.signal ?? undefined;
            signal?.addEventListener("abort", () => reject(signal?.reason));
          }),
      ) as typeof fetch;

      const pending = postThroughProxy();
      await jest.advanceTimersByTimeAsync(49_999);
      expect(signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      const response = await pending;

      expect(response.status).toBe(502);
      await expect(response.json()).resolves.toEqual(API_UNAVAILABLE);
      expect(consoleError).toHaveBeenCalledWith(
        "[proxy] falha ao chamar a API em POST /api/v1/patients: sem resposta em 50000 ms",
      );
    });

    test("resposta que chega antes do prazo não é abortada depois dele", async () => {
      globalThis.fetch = jest.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Response(JSON.stringify({ data: [] }), { status: 201 });
      }) as typeof fetch;

      const response = await postThroughProxy();
      await jest.advanceTimersByTimeAsync(60_000);

      expect(response.status).toBe(201);
      expect(signal?.aborted).toBe(false);
    });
  });
});

test("erro 503 respondido pela API é repassado com status e corpo intactos", async () => {
  const status = 503;
  const body = { error: true, code: "MAINTENANCE", message: "Em manutenção." };
  globalThis.fetch = jest.fn(async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  const { GET } = await import("./route");
  const request = new NextRequest("http://app.test/api/proxy/api/v1/patients", {
    headers: { "x-forwarded-for": "203.0.113.7" },
  });

  const response = await GET(request, { params: Promise.resolve({ path: ["api", "v1", "patients"] }) });

  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toEqual(body);
});

describe("o que o proxy deixa chegar à API", () => {
  let reached: { url: string; headers: Headers }[];

  beforeEach(() => {
    reached = [];
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      reached.push({ url: String(input), headers: new Headers(init?.headers) });
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }) as typeof fetch;
  });

  async function call(method: string, path: string[], headers: Record<string, string> = {}) {
    const route = await import("./route");
    const handler = route[method as "GET" | "POST" | "PUT" | "PATCH" | "DELETE"];
    const request = new NextRequest(`http://app.test/api/proxy/${path.join("/")}`, {
      method,
      headers: { host: "app.test", "x-forwarded-for": "203.0.113.7", ...headers },
    });
    return handler(request, { params: Promise.resolve({ path }) });
  }

  test.each([
    ["o health check", ["up"]],
    ["a emissão de token do OAuth", ["oauth", "token"]],
    ["a raiz da API sem versão", ["api", "patients"]],
    ["outra versão da API", ["api", "v2", "patients"]],
  ])("caminho fora de api/v1/ dá 404 sem chamar a API: %s", async (_label, path) => {
    const response = await call("GET", path);

    expect(response.status).toBe(404);
    expect(reached).toEqual([]);
  });

  test.each([
    ["..", ["api", "v1", "patients", "..", "..", "..", "up"]],
    [".", ["api", "v1", ".", "me"]],
    ["vazio", ["api", "v1", "", "me"]],
  ])("segmento %s no caminho dá 404 sem chamar a API", async (_label, path) => {
    const response = await call("GET", path);

    expect(response.status).toBe(404);
    expect(reached).toEqual([]);
  });

  test("escrita só passa com Sec-Fetch-Site same-origin ou, sem ele, com Origin igual ao host; o resto dá 403 sem chamar a API", async () => {
    const refused: Record<string, string>[] = [
      {},
      { "sec-fetch-site": "cross-site", origin: "http://app.test" },
      { "sec-fetch-site": "same-site", origin: "http://app.test" },
      { "sec-fetch-site": "none" },
      { origin: "https://evil.test" },
      { origin: "http://app.test.evil.test" },
      { origin: "null" },
    ];
    const accepted: Record<string, string>[] = [
      { "sec-fetch-site": "same-origin" },
      { origin: "http://app.test" },
    ];

    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      for (const headers of refused) {
        const response = await call(method, ["api", "v1", "patients", "1"], headers);

        expect({ method, headers, status: response.status }).toEqual({ method, headers, status: 403 });
      }
    }
    expect(reached).toEqual([]);

    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      for (const headers of accepted) {
        const response = await call(method, ["api", "v1", "patients", "1"], headers);

        expect({ method, headers, status: response.status }).toEqual({ method, headers, status: 200 });
      }
    }
    expect(reached).toHaveLength(8);
  });

  test("a API recebe o IP do hop confiável como X-Forwarded-For e o Bearer do cookie, sem os headers de IP e o Authorization que o navegador mandou", async () => {
    mockAccessToken = "token-da-sessao";

    const response = await call("GET", ["api", "v1", "patients"], {
      "x-forwarded-for": "198.51.100.9, 203.0.113.7",
      "x-real-ip": "198.51.100.9",
      forwarded: "for=198.51.100.9",
      authorization: "Bearer forjado",
    });

    expect(response.status).toBe(200);
    expect(reached).toHaveLength(1);
    const sent = reached[0].headers;
    expect(sent.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(sent.get("x-real-ip")).toBeNull();
    expect(sent.get("forwarded")).toBeNull();
    expect(sent.get("authorization")).toBe("Bearer token-da-sessao");
  });
});

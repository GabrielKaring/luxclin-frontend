/** @jest-environment node */

import { jsonResponse } from "../../../tests/support/fetch";

type FakeLocation = { href: string; pathname: string };

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL;
const REFRESH_URL = "http://app.test/api/auth/refresh-token";

let location: FakeLocation;
let calls: string[];

function fakeFetch(
  refresh: () => Promise<Response> | Response,
  route: (url: string, attempt: number) => Response,
) {
  const attempts = new Map<string, number>();

  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push(`${method} ${url}`);

    if (url === REFRESH_URL) {
      return method === "POST" ? refresh() : jsonResponse(405, {});
    }

    const attempt = (attempts.get(url) ?? 0) + 1;
    attempts.set(url, attempt);
    return route(url, attempt);
  }) as typeof fetch;
}

async function loadApi(): Promise<typeof import("./client").api> {
  return (await import("./client")).api;
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = "http://app.test";
  // window mínimo: atribuir href não navega nem atualiza pathname, então o destino é lido de href.
  location = { href: "http://app/appointments", pathname: "/appointments" };
  (globalThis as { window?: unknown }).window = { location };
  calls = [];
  jest.resetModules();
});

afterAll(() => {
  delete (globalThis as { window?: unknown }).window;
  if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL;
});

describe("api", () => {
  test("no 401 renova a sessão e refaz a chamada uma única vez", async () => {
    fakeFetch(
      () => new Response(null, { status: 204 }),
      (url, attempt) => {
        if (url === "/api/proxy/api/v1/me") return attempt === 1 ? jsonResponse(401, {}) : jsonResponse(200, { id: 1 });
        return jsonResponse(401, {});
      },
    );
    const api = await loadApi();

    const renewed = await api("/api/proxy/api/v1/me");

    expect(renewed.status).toBe(200);
    expect(await renewed.json()).toEqual({ id: 1 });
    expect(calls).toEqual([
      "GET /api/proxy/api/v1/me",
      `POST ${REFRESH_URL}`,
      "GET /api/proxy/api/v1/me",
    ]);

    calls = [];
    const stillUnauthorized = await api("/api/proxy/api/v1/clients");

    expect(stillUnauthorized.status).toBe(401);
    expect(calls).toEqual([
      "GET /api/proxy/api/v1/clients",
      `POST ${REFRESH_URL}`,
      "GET /api/proxy/api/v1/clients",
    ]);
  });

  test("dois 401 simultâneos compartilham uma única renovação de sessão", async () => {
    fakeFetch(
      () => new Promise((resolve) => setTimeout(() => resolve(new Response(null, { status: 204 })), 5)),
      (_url, attempt) => (attempt === 1 ? jsonResponse(401, {}) : jsonResponse(200, {})),
    );
    const api = await loadApi();

    const [a, b] = await Promise.all([api("/a"), api("/b")]);

    expect([a.status, b.status]).toEqual([200, 200]);
    expect(calls.filter((call) => call === `POST ${REFRESH_URL}`)).toHaveLength(1);
  });

  test("leva a /login só quando a renovação responde 401, e rejeita nos dois casos", async () => {
    fakeFetch(
      () => jsonResponse(500, {}),
      () => jsonResponse(401, {}),
    );

    await expect((await loadApi())("/x")).rejects.toThrow(
      "Não foi possível renovar sua sessão. Tente novamente em instantes.",
    );
    expect(location.href).toBe("http://app/appointments");

    fakeFetch(
      () => jsonResponse(401, {}),
      () => jsonResponse(401, {}),
    );

    await expect((await loadApi())("/x")).rejects.toThrow("Sessão expirada. Faça login novamente.");
    expect(location.href).toBe("/login");
  });

  test("só o 403 com ONBOARDING_INCOMPLETE navega, para o onboarding; permissão, plano e bloqueio devolvem a resposta sem sair da tela", async () => {
    const codes: Record<string, string> = {
      "/pendente": "ONBOARDING_INCOMPLETE",
      "/plano": "PLAN_UPGRADE_REQUIRED",
      "/bloqueada": "CLINIC_ACCESS_BLOCKED",
    };
    fakeFetch(
      () => new Response(null, { status: 204 }),
      (url) => jsonResponse(403, { code: codes[url] ?? "FORBIDDEN" }),
    );
    const api = await loadApi();

    for (const path of ["/proibido", "/plano", "/bloqueada"]) {
      expect((await api(path)).status).toBe(403);
    }
    expect(location.href).toBe("http://app/appointments");
    expect(calls.filter((call) => call.includes("refresh-token"))).toEqual([]);

    const pending = await api("/pendente");
    expect(location.href).toBe("/onboarding");
    expect(pending.status).toBe(403);
    expect(await pending.json()).toEqual({ code: "ONBOARDING_INCOMPLETE" });

    location.href = "http://app/onboarding";
    location.pathname = "/onboarding";
    await api("/pendente");
    expect(location.href).toBe("http://app/onboarding");
  });
});

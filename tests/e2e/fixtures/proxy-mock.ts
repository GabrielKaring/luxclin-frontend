import type { Page, Route } from "@playwright/test";

// Override client-side, por teste, do BFF `/api/proxy/*`. A baseline (server e
// client) vem do stub HTTP em tests/e2e/stub; use estes helpers quando um teste
// precisar de uma resposta específica no client sem mexer no stub.
// Atenção: `page.route` só intercepta requisições do BROWSER — para server
// components/actions, ajuste o stub (tests/e2e/stub/server.ts), não isto.

type MockResponse = {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
};

// Chave: "METHOD path", sem o prefixo /api/proxy/. Ex.: "GET api/v1/users".
type ProxyHandlers = Record<string, MockResponse | ((route: Route) => unknown)>;

const PROXY_GLOB = "**/api/proxy/**";

function routeKey(method: string, url: string): string {
  const path = new URL(url).pathname.replace(/^\/api\/proxy\//, "").replace(/\/$/, "");
  return `${method.toUpperCase()} ${path}`;
}

async function fulfill(route: Route, res: MockResponse): Promise<void> {
  await route.fulfill({
    status: res.status ?? 200,
    contentType: "application/json",
    headers: res.headers,
    body: JSON.stringify(res.body ?? {}),
  });
}

// Sem handler correspondente => aborta (falha explícita, não deixa vazar pra rede).
export async function mockProxy(page: Page, handlers: ProxyHandlers): Promise<void> {
  await page.route(PROXY_GLOB, async (route) => {
    const req = route.request();
    const key = routeKey(req.method(), req.url());
    const handler = handlers[key];

    if (!handler) {
      await route.abort("failed");
      return;
    }
    if (typeof handler === "function") {
      await handler(route);
      return;
    }
    await fulfill(route, handler);
  });
}

// Bloqueia todo I/O ao BFF (telas que não devem chamar a rede ao carregar).
export async function blockProxy(page: Page): Promise<void> {
  await page.route(PROXY_GLOB, (route) => route.abort("failed"));
}

// Helper para o formato de erro padronizado do backend do luxclin
// ({"error": true, "code": ..., "message": ..., "details": ...}).
export function apiError(
  code: string,
  message: string,
  details?: Record<string, string[] | string>,
): MockResponse["body"] {
  return { error: true, code, message, details: details ?? {} };
}

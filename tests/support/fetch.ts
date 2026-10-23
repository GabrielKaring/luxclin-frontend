export interface FakeRoute {
  method?: string;
  path: string;
  status?: number;
  body?: unknown | (() => unknown);
  headers?: Record<string, string>;
}

export interface FetchCall {
  method: string;
  url: string;
}

export function jsonResponse(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? "" : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function fakeResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  const make = () =>
    ({
      status,
      ok: status >= 200 && status < 300,
      headers: new Headers({ "content-type": "application/json", ...headers }),
      json: async () => body,
      text: async () => JSON.stringify(body),
      clone: make,
    }) as unknown as Response;
  return make();
}

export function mockFetch(routes: FakeRoute[]) {
  const calls: FetchCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ method, url });
    const route = routes.find((r) => (r.method ?? "GET") === method && url.includes(r.path));
    if (!route) return fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${method} ${url}` });
    const body = typeof route.body === "function" ? route.body() : route.body;
    return fakeResponse(route.status ?? 200, body ?? {}, route.headers);
  }) as typeof fetch;
  return calls;
}

export function holdRequests(method: string) {
  const answered = globalThis.fetch;
  globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
    (init?.method ?? "GET").toUpperCase() === method ? new Promise<Response>(() => {}) : answered(input, init),
  ) as typeof fetch;
}

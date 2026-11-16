/** @jest-environment node */
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest, type NextResponse } from "next/server";

const ORIGINAL_API_URL = process.env.API_URL;
const REFRESH_URL = "http://api.test/api/v1/auth/refresh";

function request(path: string, cookies: Record<string, string> = {}): NextRequest {
  const cookie = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");

  return new NextRequest(`http://app.test${path}`, { headers: cookie ? { cookie } : {} });
}

function backendRefresh(byToken: Record<string, () => Response>) {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) !== REFRESH_URL || init?.method !== "POST") return new Response(null, { status: 404 });

    const { refresh_token } = JSON.parse(String(init.body));
    const respond = byToken[refresh_token];

    return respond ? respond() : new Response(JSON.stringify({ code: "UNAUTHENTICATED" }), { status: 401 });
  }) as typeof fetch;
}

async function run(req: NextRequest): Promise<NextResponse> {
  const { proxy } = await import("./proxy");

  return proxy(req);
}

async function runMiddleware(req: NextRequest): Promise<NextResponse> {
  const { middleware } = await import("../../middleware");

  return middleware(req);
}

function clearedCookies(response: NextResponse): string[] {
  return response.cookies
    .getAll()
    .filter((cookie) => cookie.value === "")
    .map((cookie) => cookie.name)
    .sort();
}

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
  backendRefresh({});
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

describe("proxy de sessão", () => {
  test("deixa passar direto /api, /_next e caminho de arquivo", async () => {
    for (const path of ["/api/proxy/api/v1/me", "/_next/static/a.js", "/patients/logo.png"]) {
      const response = await run(request(path));

      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("x-middleware-request-x-pathname")).toBeNull();
    }
  });

  test("página com ponto no caminho passa pela sessão como as outras, e arquivo estático na raiz continua passando direto", async () => {
    const anonymous = await run(request("/patients/maria.silva"));
    expect(anonymous.headers.get("location")).toBe("http://app.test/login");

    const logged = await run(request("/patients/maria.silva", { access_token: "A" }));
    expect(logged.headers.get("location")).toBeNull();
    expect(logged.headers.get("x-middleware-request-x-pathname")).toBe("/patients/maria.silva");

    for (const path of ["/icon.svg", "/favicon.ico"]) {
      const response = await run(request(path));

      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-request-x-pathname")).toBeNull();
    }
  });

  test("arquivo estático com extensão em maiúsculas fica fora do matcher e passa direto pelo proxy como em minúsculas", async () => {
    const { config } = await import("../../middleware");

    for (const path of ["/apple-icon.PNG", "/fonts/Inter.WOFF2"]) {
      const response = await run(request(path));

      expect({ path, matched: unstable_doesMiddlewareMatch({ config, url: path }) }).toEqual({ path, matched: false });
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-request-x-pathname")).toBeNull();
    }
  });

  test("o middleware leva rota privada sem sessão, ou com refresh recusado, para /login apagando os três cookies", async () => {
    for (const cookies of [{}, { refresh_token: "revogado" }] as Record<string, string>[]) {
      const response = await runMiddleware(request("/patients", cookies));

      expect(response.headers.get("location")).toBe("http://app.test/login");
      expect(clearedCookies(response)).toEqual(["access_token", "refresh_token", "session_retry"]);
    }
  });

  test("com refresh aceito, volta para a mesma URL gravando os tokens novos", async () => {
    backendRefresh({
      valido: () =>
        new Response(JSON.stringify({ data: { access_token: "A2", refresh_token: "R2" } }), { status: 200 }),
    });

    const response = await run(request("/patients?q=ana", { refresh_token: "valido" }));

    expect(response.headers.get("location")).toBe("http://app.test/patients?q=ana");
    expect(response.cookies.get("access_token")?.value).toBe("A2");
    expect(response.cookies.get("refresh_token")?.value).toBe("R2");
  });

  test("o refresh da rota privada envia à API o hop confiável do X-Forwarded-For da requisição", async () => {
    const forwarded: (string | null)[] = [];
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== REFRESH_URL) return new Response(null, { status: 404 });
      forwarded.push(new Headers(init?.headers).get("x-forwarded-for"));
      return new Response(JSON.stringify({ data: { access_token: "A2", refresh_token: "R2" } }), { status: 200 });
    }) as typeof fetch;

    await runMiddleware(
      new NextRequest("http://app.test/patients", {
        headers: { cookie: "refresh_token=valido", "x-forwarded-for": "198.51.100.9, 203.0.113.7" },
      }),
    );

    expect(forwarded).toEqual(["203.0.113.7"]);
  });

  test("refresh indisponível ou com resposta ilegível vai para /session-unavailable com o caminho pedido sem _rsc", async () => {
    backendRefresh({
      fora: () => new Response("", { status: 503 }),
      ilegivel: () => new Response("<html>", { status: 200 }),
      incompleto: () => new Response(JSON.stringify({ data: { access_token: "A2" } }), { status: 200 }),
    });

    for (const token of ["fora", "ilegivel", "incompleto"]) {
      const response = await run(request("/patients?_rsc=abc&q=1", { refresh_token: token }));

      expect(response.headers.get("location")).toBe("http://app.test/session-unavailable?next=%2Fpatients%3Fq%3D1");
      expect(clearedCookies(response)).toEqual([]);
    }

    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const offline = await run(request("/patients", { refresh_token: "fora" }));

    expect(offline.headers.get("location")).toBe("http://app.test/session-unavailable?next=%2Fpatients");
  });

  test("rotas de login e cadastro com sessão vão para /dashboard, e rota pública segue com x-pathname sem _rsc", async () => {
    const logged = await run(request("/login", { access_token: "A" }));
    expect(logged.headers.get("location")).toBe("http://app.test/dashboard");

    const loggedOnRegister = await run(request("/register", { access_token: "A" }));
    expect(loggedOnRegister.headers.get("location")).toBe("http://app.test/dashboard");

    const anonymous = await run(request("/forgot-password?_rsc=1&q=a"));
    expect(anonymous.headers.get("location")).toBeNull();
    expect(anonymous.headers.get("x-middleware-request-x-pathname")).toBe("/forgot-password?q=a");
  });

  test("o link de confirmação de presença abre sem redirecionar, com sessão, sem sessão ou só com refresh, e sem tentar renovar a sessão", async () => {
    for (const cookies of [{}, { access_token: "A" }, { refresh_token: "R" }] as Record<string, string>[]) {
      const response = await runMiddleware(request("/confirm-appointment?token=abc", cookies));

      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  describe("Content-Security-Policy por requisição", () => {
    function nonceOf(policy: string | null): string | undefined {
      return policy?.match(/'nonce-([^']+)'/)?.[1];
    }

    test("toda saída do proxy, redirect ou não, responde com a CSP da requisição", async () => {
      backendRefresh({
        valido: () =>
          new Response(JSON.stringify({ data: { access_token: "A2", refresh_token: "R2" } }), { status: 200 }),
        fora: () => new Response("", { status: 503 }),
      });

      const cases: [NextRequest, string | null][] = [
        [request("/forgot-password"), null],
        [request("/_next/static/a.js"), null],
        [request("/patients", { access_token: "A" }), null],
        [request("/patients"), "http://app.test/login"],
        [request("/login", { access_token: "A" }), "http://app.test/dashboard"],
        [request("/patients", { refresh_token: "valido" }), "http://app.test/patients"],
        [request("/patients", { refresh_token: "fora" }), "http://app.test/session-unavailable?next=%2Fpatients"],
      ];

      for (const [req, location] of cases) {
        const response = await run(req);
        const policy = response.headers.get("content-security-policy");

        expect(response.headers.get("location")).toBe(location);
        expect(nonceOf(policy)).toEqual(expect.any(String));
      }
    });

    test("ao seguir para a página, entrega à renderização a mesma CSP e o mesmo nonce da resposta", async () => {
      for (const req of [
        request("/forgot-password"),
        request("/_next/static/a.js"),
        request("/patients", { access_token: "A" }),
      ]) {
        const response = await run(req);
        const policy = response.headers.get("content-security-policy");

        expect(response.headers.get("x-middleware-next")).toBe("1");
        expect(response.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
        expect(response.headers.get("x-middleware-request-x-nonce")).toBe(nonceOf(policy));
      }
    });

    test("duas requisições à mesma página recebem nonces diferentes", async () => {
      const first = await run(request("/forgot-password"));
      const second = await run(request("/forgot-password"));

      expect(nonceOf(first.headers.get("content-security-policy"))).not.toBe(
        nonceOf(second.headers.get("content-security-policy"))
      );
    });
  });
});

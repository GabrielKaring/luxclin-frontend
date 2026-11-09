/** @jest-environment node */
import {
  buildContentSecurityPolicy,
  generateNonce,
  type ContentSecurityPolicySources,
} from "./content-security-policy";

const R2 = "https://*.r2.cloudflarestorage.com";

function directives(sources: Partial<ContentSecurityPolicySources> = {}): Map<string, string[]> {
  const policy = buildContentSecurityPolicy({ nonce: "abc123", development: false, ...sources });

  return new Map(
    policy.split(";").map((directive) => {
      const [name, ...values] = directive.trim().split(/\s+/);
      return [name, values];
    })
  );
}

describe("montagem da Content-Security-Policy", () => {
  test("o script-src aceita só o nonce da requisição com strict-dynamic, e unsafe-eval apenas em development", () => {
    const production = directives({ nonce: "abc123" }).get("script-src");

    expect(production).toEqual(expect.arrayContaining(["'nonce-abc123'", "'strict-dynamic'"]));
    expect(production).not.toContain("'unsafe-eval'");
    expect(production).not.toContain("'unsafe-inline'");
    expect(directives({ development: true }).get("script-src")).toContain("'unsafe-eval'");
  });

  test("proíbe a página dentro de frame e o uso de object", () => {
    const policy = directives();

    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
  });

  test.each([["http://nginx:8080/api/v1"], ["https://api.luxclin.test/api/v1"]])(
    "img-src fora de development ignora a origem do API_URL (%p) e fica só com as fontes fixas e o R2",
    (apiUrl) => {
      expect(directives({ apiUrl }).get("img-src")).toEqual(["'self'", "blob:", "data:", R2]);
    }
  );

  test("img-src em development aceita a origem do backend e o R2", () => {
    expect(directives({ development: true, apiUrl: "https://api.luxclin.test/api/v1" }).get("img-src")).toEqual(
      expect.arrayContaining(["'self'", "https://api.luxclin.test", R2])
    );
  });

  test.each([[undefined], [""], ["   "], ["não é url"]])(
    "img-src em development sem API_URL utilizável (%p) fica só com as fontes fixas e o R2",
    (apiUrl) => {
      expect(directives({ development: true, apiUrl }).get("img-src")).toEqual(["'self'", "blob:", "data:", R2]);
    }
  );

  test.each([
    ["https", "wss://ws.luxclin.test:443"],
    ["http", "ws://ws.luxclin.test:8080"],
  ])("connect-src com Reverb em %s abre o websocket na porta configurada", (scheme, expected) => {
    const port = scheme === "https" ? "443" : "8080";
    const connectSrc = directives({ realtimeHost: "ws.luxclin.test", realtimePort: port, realtimeScheme: scheme }).get(
      "connect-src"
    );

    expect(connectSrc).toEqual(["'self'", expected]);
  });

  test("connect-src sem host do Reverb fica só com 'self'", () => {
    expect(directives({ realtimeHost: "", realtimePort: "443", realtimeScheme: "https" }).get("connect-src")).toEqual([
      "'self'",
    ]);
  });
});

describe("nonce da requisição", () => {
  test("cada chamada gera um valor novo em base64 com 16 bytes", () => {
    const nonces = Array.from({ length: 20 }, () => generateNonce());

    expect(new Set(nonces).size).toBe(nonces.length);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
      expect(nonce.length % 4).toBe(0);
      expect(atob(nonce)).toHaveLength(16);
    }
  });
});

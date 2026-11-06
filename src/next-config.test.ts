/** @jest-environment node */

import nextConfig from "../next.config";

describe("configuração exportada do Next", () => {
  test("o servidor não anuncia o framework no cabeçalho X-Powered-By", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  test("toda rota sai com os headers de segurança fixos, e a CSP fica fora da configuração estática", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const everyPath = rules.find((rule) => rule.source === "/:path*");

    expect(everyPath?.headers).toEqual(
      expect.arrayContaining([
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ])
    );
    const keys = rules.flatMap((rule) => rule.headers.map((header) => header.key.toLowerCase()));
    expect(keys).not.toContain("content-security-policy");
    expect(new Set(keys).size).toBe(keys.length);
  });
});
